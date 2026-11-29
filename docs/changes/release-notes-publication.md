# Change Contract: release-notes-publication

**Status:** closed<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-11-29<br>
- **Operation Mode**: autonomous

- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Append one line as the last act before handing over, in the same commit that changes Current responsibility. The note says what you did and states facts that change the next owner's situation; evidence stays in your own section.

| Commit date | Commit time (CET, minute precision) | From | To | Note |
|---|---|---|---|---|
| 2026-11-29 | 17:32 | Project Manager | Architect | User approved autonomous start at 17:31 CET. Stable v0.37.0 is blocked until this Change is integrated. |
| 2026-11-29 | 17:35 | Architect | Admin | Specification complete and `approved` (`US_REL_RELEASE` AC-5, `REQ_REL_RELEASEACTION` AC-6..8, `SPEC_REL_RELEASEACTION`, `SPEC_REL_CHANNEL` snippet aligned); strict Sphinx build and format/persona tests pass. |
| 2026-11-29 | 17:36 | Admin | Developer | `release.yml` and the release template are done. `scripts/release-notes-publication.mjs` does not exist yet and the workflow calls it; its call interface is in my Infrastructure Impact section. |
| 2026-11-29 | 17:38 | Developer | Tester | Helper `scripts/release-notes-publication.mjs` implemented to the Admin interface, with 9 unit tests; 3 Needs set `implemented`. The release.yml order and the draft-mismatch blocking of Marketplace steps are workflow facts and are not covered by my tests. |
| 2026-11-29 | 17:43 | Tester | Quality | 47 system tests added, no defect in the helper or workflow; full suite and lint pass. One open spec question: an em-dash `(Pre-Release)` heading is read as stable (see Test Design). |
| 2026-11-29 | 17:45 | Quality | Developer | `blocked` at `cb1af218`: suite, lint and docs pass, but a stable tag accepts a `(Pre-Release) — Title` heading and would publish it as stable; the fix is in `extractReleaseBody`, details in Open Findings. |
| 2026-11-29 | 17:46 | Developer | Quality | Finding fixed in `extractReleaseBody` with tests for both tags; the Tester's em-dash case was changed to the new rule. `SPEC_REL_RELEASEACTION` still words the marker as `(Pre-Release)(?:\s+-.*)?$`, narrower than the code; the Architect owns that wording. |
| 2026-11-29 | 17:48 | Quality | Project Manager | `proceed` at `ac72cbe5`: the em-dash channel defect is fixed and tested, suite 1118 pass, Open Findings `None`. The live GitHub run at the v0.37.0 tag stays with User validation; Documentation Impact still holds its template. |
| 2026-11-29 | 17:49 | Project Manager | Architect | Confirmed the remaining spec mismatch: a pre-release marker followed by an em dash is pre-release in the tested implementation but not in the specification regex. The v0.37.0 tag remains held. |
| 2026-11-29 | 17:50 | Architect | Project Manager | Aligned `SPEC_REL_RELEASEACTION` channel check to `^##\s+v<version>\s+\(Pre-Release\)` (matching any following separator, including em dash, and the tested implementation); strict Sphinx build and format/persona tests pass. |

## Intent And Outcome

**Owner:** Project Manager<br>
**Status:** approved<br>
**Approval evidence:** 2026-11-29 17:31 CET

### Goal

Publish only the User-approved title and body as the initial public GitHub Release, on both release channels. This Change unblocks [stable v0.37.0](../releases/v0.37.0.md); its tag remains held.

### Value

GitHub-generated notes become public before a later edit can apply the approved text. Verifying the actual draft before publishing protects the approval boundary and prevents Marketplace publication from continuing when that check fails.

### Scope

- Keep the GitHub Release title equal to the tag. Use the matching version and channel entry in the tagged commit's release notes as the source for the public body. The Release Contract records User approval of that exact title and body before the tag is pushed.
- Validate the intended content before publication. Missing, empty, ambiguous, or wrong-channel notes block publication. Create a GitHub Release draft without generated notes, verify that its title and body match the expected content, and only then publish it and continue to Marketplace publication.
- Update the relevant publication requirements, specification, workflow, Release Contract template, and tests. Preserve stable and pre-release channel semantics, existing VSIX delivery, and Marketplace OIDC.
- Impact discovery starts at `MOD_DISTRIBUTION` and `REQ_REL_RELEASEACTION`. Direct links identify `SPEC_REL_RELEASEACTION`, `US_REL_RELEASE`, `REQ_REL_CHANNEL`, `REQ_REL_PKGCONTRACT`, and `SPEC_REL_COREGH` as candidates for Architect review; linkage alone does not require an edit.
- The paused release keeps its existing product scope. Its separate approval of the exact public title and body, tag push, and publication stay with the Release Contract.

### Observable Outcome

- For stable and pre-release fixtures, the selected committed body and tag title match the draft and are the first title and body made public.
- Missing, empty, ambiguous, or wrong-channel notes stop the run before publication. A draft mismatch leaves the draft unpublished and prevents Marketplace publication.
- Automated checks exercise both channels and failure paths without publishing a real release. The v0.37.0 release can resume after this Change is integrated and its publication preflight is renewed.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-11-29 17:31 CET) |
| Version control | yes | Project Manager | Local branch `feature/release-notes-publication`; squash-integrated into `development` at `e53e519d`; the branch is retained | merged |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete (strict Sphinx build exit 0; format/persona tests 19 passed) |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected | complete |
| Documentation impact | not applicable: no user-facing document describes how the GitHub Release body is produced | Technical Writer | Reviewed README, user guides, and package READMEs; download and pre-release guidance remains accurate | not applicable |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete (helper plus 9 unit tests; lint 0 errors) |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete (see Test Design) |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted (2026-11-29 18:31 CET; technical evidence) |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Owner:** Architect<br>
**Status:** complete

| Artifact | Change | Rationale |
|---|---|---|
| `US_REL_RELEASE` (`us_rel.rst`) | modify | Add AC-5 (L0 outcome, no mechanism): only User-approved title and release notes become public; missing, ambiguous, wrong-channel, or mismatched notes stop publication before anything becomes public. |
| `REQ_REL_RELEASEACTION` (`req_rel.rst`) | modify | Keep AC-4 (title = tag); add AC-6 (extract from `docs/releasenotes.md` by version + channel, `generate_release_notes: false`, fail on missing/empty/ambiguous/wrong-channel), AC-7 (create draft, verify title/body/prerelease by draft ID, publish only on match, block Marketplace on failure), and AC-8 (Release Contract template User-approval gate for exact public title and body before tag push). |
| `SPEC_REL_RELEASEACTION` (`spec_rel.rst`) | modify | Replace legacy v2 snippet with full design: zero-dependency ESM helper `scripts/release-notes-publication.mjs`, fail-fast extraction before build, `softprops/action-gh-release@v3` with `draft: true` and `generate_release_notes: false`, draft verification via `GET /repos/{owner}/{repo}/releases/{id}` (not `/releases/tags/{tag}`), publish via `PATCH` `{ "draft": false }`, then unchanged Marketplace OIDC steps. |
| `SPEC_REL_CHANNEL` (`spec_rel.rst`) | modify | Align workflow snippet with `draft: true`, `generate_release_notes: false`, `name`, and `body_path` so it does not contradict `SPEC_REL_RELEASEACTION`. |

All modified Needs are `approved`; the implementing owner sets `implemented`. No edit needed for `REQ_REL_CHANNEL`, `REQ_REL_PKGCONTRACT`, `SPEC_REL_COREGH`, or `SPEC_REL_MKTPUBLISH`.

| Decision or check | Evidence |
|---|---|
| Release title stays equal to tag (`vX.Y.Z` or `vX.Y.Z-pre`); body is the matched `## v<version>...` section of `docs/releasenotes.md` (with trailing `---` and outer blank lines trimmed, LF-normalised, content after heading required non-empty). Keeping the `## ` heading line preserves the descriptive release subtitle (e.g. `Actors in Git Worktrees`) and `(Pre-Release)` marker while rejecting heading-only sections as empty. | `REQ_REL_RELEASEACTION` AC-4, AC-6; `SPEC_REL_RELEASEACTION`; `docs/releasenotes.md`. |
| Pure Node.js ESM helper (`scripts/release-notes-publication.mjs`, zero external dependencies): `release.yml` already sets up Node 22 and does not set up Python, and Vitest can import and test all extraction, comparison, and failure paths directly without publishing a real release. | `.github/workflows/release.yml`, `SPEC_REL_RELEASEACTION`. |
| Draft verification MUST fetch by `steps.create_release.outputs.id` (`GET /repos/{owner}/{repo}/releases/{id}`), because GitHub's `/releases/tags/{tag}` endpoint returns 404 for draft releases. On any title, normalised-body, or `prerelease` mismatch the step exits non-zero, leaving the draft unpublished and blocking all six `vsce publish --oidc` steps. | `SPEC_REL_RELEASEACTION` step 4, AC-4. |
| Depth-2 impact discovery from `REQ_REL_RELEASEACTION`, `REQ_REL_CHANNEL`, `REQ_REL_NOTESTARGET`. | `get_need_links.py --direction both --depth 2 --flat --no-build`; confirmed no other Need is contradicted. |
| Strict Sphinx build and format/persona tests. | `python -m sphinx -W --keep-going -E -b html . <tmp> -q`: exit 0; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts`: 19 passed. |
| Channel marker alignment (em dash): updated `SPEC_REL_RELEASEACTION` channel check from `(?:\s+-.*)?$` to `^##\s+v<version>\s+\(Pre-Release\)` (accepting any trailing separator such as `-` or `—`), matching `scripts/release-notes-publication.mjs:35` and preventing a `(Pre-Release) — Title` heading from being misclassified as stable. | `docs/design/spec_rel.rst`, strict Sphinx build exit 0. |

**Notes for the next owners:** Admin: update `.github/workflows/release.yml` (fail-fast extract step, `draft: true`, `generate_release_notes: false`, `name`, `body_path`, verify-by-ID step, `PATCH` publish step before Marketplace OIDC) and `docs/Jarvis Contracts/release.md` (User-owned gate recording exact public GitHub Release title and body approval before tag push). Developer: implement `scripts/release-notes-publication.mjs` and unit tests (or align with Admin on ownership) and set modified Needs to `implemented`. Tester: add requirement-level tests covering stable and pre-release fixtures, missing/empty/ambiguous/wrong-channel failures, and draft-mismatch failure blocking publish + Marketplace without publishing a real release. Technical Writer: check if any release-process user doc needs a note (likely not applicable — internal release workflow).

## Infrastructure Impact

**Owner:** Admin<br>
**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.github/workflows/release.yml` | Order now follows `SPEC_REL_RELEASEACTION`: extract and validate notes (after `setup-node`, before `npm ci`); build and package seven VSIX unchanged; create draft (`id: create_release`, `name` = tag, `body_path`, `draft: true`, `generate_release_notes: false`, `prerelease`, seven VSIX globs); verify draft by release ID; publish with `gh api --method PATCH repos/$GITHUB_REPOSITORY/releases/<id> -F draft=false`; six Marketplace OIDC steps unchanged and last. | Done. YAML parse and order check pass: extract < packages < create < verify < publish < Marketplace; 7 package steps, 6 Marketplace steps, 7 VSIX globs. Not run live: any `v*` tag also publishes to the Marketplace, so the first live run is the v0.37.0 tag. |
| `docs/Jarvis Contracts/release.md` | New User-owned gate row `Public content approval` (`AC-8`); Publication shows the exact content with the helper's `extract` command before the tag and describes the draft verification in step 4. | Done. Strict Sphinx build exit 0. |
| `scripts/release-notes-publication.mjs` | Does not exist yet; `release.yml` and the template call it. It is the Developer's unit (Architect's note); the call interface below is fixed by this row. | Developer implements to this interface. |

**Helper interface used by `release.yml` and the template (Node 22 ESM, no dependencies):**

- `node scripts/release-notes-publication.mjs extract --tag <tag> --notes <file> --out <file>`: validates the tag (`^v\d+\.\d+\.\d+(-pre)?$`), selects the entry, writes the LF-normalised body to `--out`, exits 0. Missing, empty, ambiguous, wrong-channel or invalid tag: message on stderr, exit non-zero, no output file.
- `node scripts/release-notes-publication.mjs verify --tag <tag> --body-file <file> --repo <owner/repo> --release-id <id>`: reads `GH_TOKEN` from the environment, fetches `GET /repos/{repo}/releases/{id}`, compares `name` with the tag, the body (CRLF to LF, trimmed) with the file, and `prerelease` with the tag channel; exit non-zero on any mismatch or API failure, with the differing field named on stderr.
- Both operations are also exported as functions so Vitest tests them without a network or a real release; `verify` takes an injectable fetch.

**Behavior worth knowing for tests (softprops/action-gh-release@v3, read from source at SHA `8a0cd651`):** a non-pre-release is created as draft and finalized to published after the uploads unless `draft: true`; with `draft: true` it stays a draft. If a release for the tag exists, the action keeps its draft state and overwrites name and body from the inputs, so a re-run after publication updates the body with the same text and the verify step still passes. `body_path` unreadable only warns and falls back to `body`, hence the separate extract step.

## Implementation And Unit Verification

**Owner:** Developer<br>
**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Interface | Exports `parseTag`, `extractReleaseBody`, `compareDraft`, `verifyDraft` (injectable `fetchImpl`) and `main`; the CLI runs only when the file is the entry point | Separate library and CLI files | One zero-dependency file, as `SPEC_REL_RELEASEACTION` asks; Vitest imports it directly. |
| Section selection | Heading `^##\s+v<version>(?=\s\|$)`; channel from `(Pre-Release)` after the version; section ends at the next `## `; trailing blank lines and one `---` removed; the heading line stays in the body | Match by prefix | A longer version (`v0.37.01`) is not a match; a heading-only section is empty. |
| Failure behaviour | Every failure throws; the CLI prints one stderr line and exits 1; `extract` writes `--out` only after success | Write a partial file | No stale body can reach `body_path`. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `scripts/release-notes-publication.mjs` | new helper: `extract` and `verify` per the Infrastructure Impact interface | `npx vitest run` @ this commit: 9 new tests in `src/tests/release-notes-publication.test.ts` pass; CLI run against `docs/releasenotes.md`: `v0.37.0` and `v0.35.1-pre` extract, `v0.35.1` exits 1 (wrong channel) |
| `docs/**/*.rst` | `US_REL_RELEASE`, `REQ_REL_RELEASEACTION`, `SPEC_REL_RELEASEACTION` set `implemented` (`SPEC_REL_CHANNEL` already was) | `scripts/check_contract_needs.py` |
| `scripts/release-notes-publication.mjs` (finding rework) | Channel read from `(Pre-Release)` right after the version, whatever follows; repository pattern rejects `../r`; `extract` removes a stale `--out` first | `npx vitest run` @ this commit: 1118 pass; the stable tag fails and `-pre` extracts for an em-dash heading (`release-notes-publication.test.ts`); the Tester's former fail-closed case in `release-notes-publication-system.test.ts` now asserts the same rule |

## Test Design

**Owner:** Tester<br>
**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Workflow extract command run for real: `v0.37.0`, `v0.35.1-pre`; missing, wrong channel (both ways), invalid tag stop with exit 1 and write no body file | system | `REQ_REL_RELEASEACTION` AC-6, `US_REL_RELEASE` AC-5 | `src/tests/release-notes-publication-system.test.ts` |
| Extraction boundaries: subsections and inner `---` kept, next `##` ends the entry, no prefix or dot-wildcard match, same version in both channels ambiguous, empty entry, CRLF, argument errors | system | `REQ_REL_RELEASEACTION` AC-6, `SPEC_REL_RELEASEACTION` | same file |
| Every `## v…` entry of the committed `docs/releasenotes.md` extracts for its own channel and is rejected for the other; no version appears twice | system | `REQ_REL_RELEASEACTION` AC-6 | same file |
| Draft verification: wrong title, body, channel each name the field; by-id URL, token, transport and HTTP errors; unsafe repo or id refused | system | `REQ_REL_RELEASEACTION` AC-7, `SPEC_REL_RELEASEACTION` AC-4 | same file |
| Workflow verify command run for real against a stubbed `fetch`: match passes with exit 0 and the id from the draft step; mismatch, 404, missing token exit 1 | system | `REQ_REL_RELEASEACTION` AC-7 | same file |
| `release.yml`: order extract < package < draft < verify < publish < six Marketplace steps; `draft: true`, no generated notes, title and body file, seven VSIX files; publish clears the flag of the verified id only; no `if`, `continue-on-error` or second job | system (static) | `REQ_REL_RELEASEACTION` AC-6..7, `SPEC_REL_RELEASEACTION` AC-3, AC-5 | same file |
| Release template: User-owned Public content approval gate, publish condition, documented extract command runs for both channels, failure is a finding | system | `REQ_REL_RELEASEACTION` AC-8, `SPEC_REL_RELEASEACTION` AC-6 | same file |

**Method:** 47 tests, black-box from the requirements. The workflow's own `run` lines are taken from `release.yml` and executed against the real helper; GitHub is replaced by a stubbed `fetch`. Mutation check: 13 mutations (helper: field compare, by-id URL, repo regex, boundary, ambiguity, `###` end, empty check; workflow: draft, generated notes, publish flag, publish id, title), 12 caught, 1 equivalent (whitespace of the marker, shadowed by the boundary lookahead). Full suite 1117 pass, lint 0 errors.

**Limits:** The live run (tag push, real GitHub API, Marketplace steps blocked by a failed step in GitHub itself) stays with User validation at v0.37.0; the tests prove the step order and absence of bypass conditions, not GitHub's behaviour.

**Observations for Architect and Quality (no test encodes them; decision open):**
- A pre-release heading with an em dash, `## v0.38.0 (Pre-Release) — Title`, does not match the marker regex `(?:\s+-.*)?`. For a `-pre` tag it fails closed with the misleading text "is not marked (Pre-Release)". For the stable tag it is accepted as a stable entry, so a pre-release entry could be published as stable. Committed notes use `-` only for pre-release entries today; stable entries use em dashes, so the habit exists. `REQ_REL_CHANNEL` AC-7 only requires the heading to carry `(Pre-Release)`.
- The repository check `[\w.-]+/[\w.-]+` accepts `../r`; the value comes from `GITHUB_REPOSITORY`, so this is not reachable in CI.
- A stale `--out` file is not removed when extraction fails; irrelevant on a fresh runner.

## Quality Review

**Owner:** Quality<br>
**Status:** proceed

**Current judgment:** `proceed` at `ac72cbe5`. The workflow order, the draft-then-verify-then-publish chain with no bypass condition, the by-id verification and the template gate match the specification. The earlier defect (a `(Pre-Release)` heading continuing with an em dash was read as stable) is fixed: the channel is read from `(Pre-Release)` right after the version, so that heading fails for the stable tag and extracts for `-pre`; both cases are tests. The Developer also tightened the repository check (`../r` refused) and clears a stale `--out` before extraction. Of three mutations two are caught (marker regex restored, repository regex loosened); removing the stale-file `rmSync` survives, which is harmless on a fresh runner and outside the finding. Left to User validation: the live run at the v0.37.0 tag (GitHub draft, publish and Marketplace blocking). Minor, the Project Manager's or Technical Writer's: Documentation Impact still holds its template and the User validation row is untouched.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Code review against the specification | `scripts/release-notes-publication.mjs`, `.github/workflows/release.yml`, `docs/Jarvis Contracts/release.md` against `REQ_REL_RELEASEACTION` AC-6..8, `REQ_REL_CHANNEL` AC-7, `SPEC_REL_RELEASEACTION` | Read the helper; ran `extractReleaseBody` on `## v0.38.0 (Pre-Release) — Title` for `v0.38.0` and `v0.38.0-pre` | Stable tag accepts a pre-release heading with an em dash (Open Findings) | GitHub behaviour (draft, publish, Marketplace blocking) not run; first live run is the v0.37.0 tag |

### Test Execution

Quality executes the tests the change affects, and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full suite | `npx vitest run --testTimeout 15000` @ cb1af218 | pass: 84 files, 1117 tests |
| Compile | `npm run compile:packages` @ cb1af218 | pass: exit 0 |
| Lint | `npm run lint` @ cb1af218 | pass: 0 errors, 224 warnings |
| Strict docs build | `python -m sphinx -W --keep-going -b html docs docs/_build/html -E -q` @ cb1af218 | pass |
| Script tests | `python -m unittest discover scripts` @ cb1af218 | pass: OK |
| Needs check | `python scripts/check_contract_needs.py --contract docs/changes/release-notes-publication.md` @ cb1af218 | only `REQ_REL_NEEDSCHECK` AC-4 hits: Project Manager closure step |
| Em-dash heading probe | `node -e` import of the helper, stable and `-pre` tag @ cb1af218 | fail at cb1af218 (stable accepted); fixed at ac72cbe5, see the rows below |
| Re-run after fix | `npx vitest run --testTimeout 15000`, `npm run compile:packages`, `npm run lint`, `python -m unittest discover scripts`, strict docs build @ ac72cbe5 | pass: 84 files, 1118 tests; compile exit 0; lint 0 errors, 224 warnings; script tests OK; docs pass |
| Mutation: marker regex restored, repository regex loosened, `rmSync` removed | targeted edit, then the two release-notes test files @ ac72cbe5 | two caught (2 and 1 failing tests); `rmSync` survives (stale `--out` only); reverted, tree clean |
| Clean-tree VSIX | not run: no package, manifest, README or build file changed (`git diff --stat development...HEAD`) | not applicable |

Quality communicates its `proceed` judgment and supporting evidence directly to the Project Manager.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Owner:** User<br>
**Recorded by:** Project Manager<br>
**Status:** accepted

After Quality's `proceed`, the Project Manager presents the observable outcome. The User executes the validation procedures and communicates the decision directly to the Project Manager, who records it here. If the User requests changes, the Project Manager transfers responsibility to the artifact owner who can produce the required outcome.

| Validation | Observation | Date |
|---|---|---|
| `US_REL_RELEASE` AC-5: publish the approved GitHub Release content | The User accepted on Quality's automated evidence for both channels and the Architect's specification alignment. No live GitHub Release was published during validation; that evidence belongs to the v0.37.0 Release Contract. This acceptance does not approve the public v0.37.0 title and body or the tag push. | 2026-11-29 |

**Decision:** accepted (2026-11-29 18:31 CET)

## Closure

**Owner:** Project Manager<br>
**Status:** closed

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`.

**Final outcome:** The workflow prepares a private GitHub Release draft, verifies its title and body, and publishes only after a match. The User accepted on automated evidence; the real GitHub run remains with the v0.37.0 Release Contract. The Needs gate passed at `8d1752c4`. Squash commit `e53e519d` is on `development`, the feature branch is retained, and statistics are in `.syspilot/stats/release-notes-publication-stat.md`.
