# Change Contract: release-yml-idempotent-marketplace-publish

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/release-yml-idempotent-marketplace-publish<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-23T09:16Z | Project Manager | Architect@Crew2 | User approved `Intent & Release` (`checked @ 2770a4e4`) at `2026-12-23T09:16Z`, `Operation Mode: autonomous`. Next: `Architecture & Specification` (then `Design Review` by Developer, `Infrastructure Impact` by Admin, `Implementation`, `User Documentation`, `Acceptance Testing`, Quality review). |
| 2026-12-23T10:30Z | Architect | Developer@Crew2 | Architecture & Specification `done @ 31d0e4b5`; autonomous. Next: Design Review (Developer), then Admin Infrastructure Impact. Notes: the platform check for `vsce show --json` output shape and the `!cancelled()` step condition are for Design Review to confirm. |
| 2026-12-23T10:45Z | Developer@Crew2 | Architect@Crew2 | Design Review `done @ f0a88922`: three simpler alternatives recorded for decision. Confirmed live: `npx vsce show <id> --json` returns `versions[].version` (49 entries for jarvis-core, `versionsTruncated: false`), pre-release and stable in one list, so the channel-blind skip check works. `!cancelled()` is valid GitHub Actions syntax; it also runs after a failed earlier step, hence the Release-verified guard is needed. Next: Architect decides each; then Admin Infrastructure Impact. |
| 2026-12-23T10:40Z | Architect | Admin@Crew2 | Design Review checked: all three alternatives rejected with reasons in Design Review. Next: Infrastructure Impact (release.yml and script touch CI only; no gitignore/package change expected). |
| 2026-12-23T10:30Z | Admin@Crew2 | Developer@Crew2 | Infrastructure Impact `done @ b170b3dd`: release.yml and the new `scripts/marketplace-publish.mjs` are the infrastructure change, nothing else; the new paths are not ignored and `.mjs` has no lint gate. Next: Implementation. Pins to move: `release-notes-publication-system.test.ts` forbids any `if`/`cancelled()` and filters on `vsce publish`; `release-oidc-publishing` and `release-channel` filter on `vsce publish` (keep `$CHANNEL_FLAG` last, no `env`). The publish-release `gh api` step needs an `id` for the guard. `vsce show --json` is unverified on CI's 4.1.1 (local 3.7.1). |
| 2026-12-23T11:10Z | Developer@Crew2 | Technical Writer@Crew2 | Implementation `done @ 8181179b`: added `scripts/marketplace-publish.mjs` (version from VSIX, `vsce show --json` skip, OIDC publish with channel flag, 3 attempts / 15 s & 45 s pauses / re-check), updated `.github/workflows/release.yml` (`id: publish_release`, `!cancelled()` guard on all 7 steps), updated 3 pinned release tests + new offline `src/tests/marketplace-publish.test.ts`, set 3 Needs `implemented`. Next: User Documentation, then Acceptance Testing. |
| 2026-12-23T11:38Z | Technical Writer@Crew2 | Tester@Crew2 | User Documentation recorded `n/a` (CI-only Marketplace publish workflow and helper script; sweep across `docs/user guides/`, `docs/userdocs/`, `packages/*/README.md`, `README.md`, `CONTRIBUTING.md` found 0 affected surfaces and `DOC_GETTING_STARTED` unchanged). Next: Acceptance Testing. |
| 2026-12-23T11:40Z | Tester@Crew2 | Quality@Crew2 | Acceptance Testing `done @ 41127819`: added offline adversarial `main()` checks (skip-when-listed, `show` failure fallback, stop retrying once listed after failed publish), multi-VSIX glob rejection, and `--extension` ID to package pairing check; lint (0 warnings), build, and full Vitest (132/132 files, 2185 passed, 3 skipped) pass. Live `@vscode/vsce` 4.1.1 `show --json` and GitHub Actions OIDC re-run remain unverified until the first CI release run. Next: Quality review. |
| 2026-12-23T11:43Z | Quality@Crew2 | Architect@Crew2 | Round 1 blocked. Resolve the same-tag rerun's handling of already-public assets with PM if scope changes, reconcile the workflow specification, then route for implementation and acceptance evidence. The read-only 4.1.1 lookup passed. |
| 2026-12-23T12:55Z | Architect | Developer@Crew2 | Round 1 answered: Architecture & Specification `done @ fd798c5f` (F2 wording fixed; F1 design: `find_release` gate, `verify_release` always, seven-asset check, new REQ AC-12 / SPEC AC-12..14). Implementation reopened for F1; Tester to rehearse F3 afterward (non-publishing rehearsal; live OIDC deferral needs explicit PM/User decision). |
| 2026-12-23T12:50Z | Developer@Crew2 | Tester@Crew2 | Implementation `done @ 51d13f93` (round 1 F1): added `find_release` step gating `create_release` and `publish_release`, `verify_release` runs on found or created id and checks all seven VSIX asset names (`expectedAssets` in `scripts/release-notes-publication.mjs`), Marketplace steps require `!cancelled() && steps.verify_release.conclusion == 'success' && steps.publish_release.conclusion != 'failure'`; updated `release-notes-publication-system.test.ts`; set `SPEC_REL_RELEASEACTION` `implemented`. Next: Acceptance Testing (F3 rehearsal). |
| 2026-12-23T11:53Z | Tester@Crew2 | Quality@Crew2 | Acceptance Testing `done @ 7ae67d47`: non-publishing same-tag recovery rehearsal added and passing (4/4 release test files, 93 tests; lint 0 warnings, build exit 0); PM/User approved F1 scope expansion (`find_release` + seven-asset verify) and F3 deferral of live GitHub Actions OIDC publish/rerun + CI `@vscode/vsce` 4.1.1 CLI execution to `v0.46.0-pre` (deferred, not run). Next: Quality Round 2 review. |
| 2026-12-23T11:56Z | Quality@Crew2 | Architect@Crew2 | Round 2: same-tag reuse and non-publishing rehearsal verified, but the release check accepts an empty upload placeholder and the specification retains a conflicting gate. Reconcile both, then route to Developer and Tester. Live evidence remains deferred. |
| 2026-12-23T13:10Z | Architect | Developer@Crew2 | Round 2 answered: Architecture & Specification `done @ 7a34b9ed`. F5 wording fixed. F4 spec: release reuse requires each of the seven VSIX assets uploaded and nonzero size, diagnostic names the asset, no automatic repair (SPEC AC-13, REQ AC-12). Implementation reopened for F4; Tester to cover the zero-size boundary in the offline rehearsal. |
| 2026-12-23T13:05Z | Developer@Crew2 | Tester@Crew2 | Implementation `done @ 4abab090` (round 2 F4): `compareDraft`/`verifyDraft` now require each expected VSIX asset to have `state === 'uploaded'` and finite `size > 0`, reporting `assets: incomplete <name> (<reason>)`; updated fixtures and added `starter`/size-zero cases in both `release-notes-publication-system.test.ts` and `marketplace-publish.test.ts`. Next: Acceptance Testing (round 2 verification). |
| 2026-12-23T12:00Z | Tester@Crew2 | Quality@Crew2 | Round 2 F4 verified (`4abab090`): `Acceptance Testing` `done @ 4abab090`. Confirmed `compareDraft` rejects `starter`/size-0 and `uploaded`/size-0 assets with named diagnostics, and offline rehearsal blocks all Marketplace steps without touching `create_release`. Full gate passed: lint (0 warnings), build (exit 0), Vitest 132/132 files, 2191 passed, 3 skipped. Live OIDC publish/rerun + CI `@vscode/vsce` 4.1.1 CLI remain deferred to `v0.46.0-pre`. Next: Quality Round 3 review. |
| 2026-12-23T12:02Z | Quality@Crew2 | Project Manager | Round 3: proceed to Integration & Closure. All findings resolved within the approved scope; carry the deferred live OIDC rerun and CI CLI checks into `v0.46.0-pre` validation. |
| 2026-12-23T12:05Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/release-yml-idempotent-marketplace-publish` (`2424035f`) into `development` (`2cd6aa5c`, branch retained), generated `.syspilot/stats/release-yml-idempotent-marketplace-publish-stat.md`, pushed `development`, detached `Crew2` onto `development`, and released `development` and `Crew2`. Live OIDC publish/rerun + CI `@vscode/vsce` 4.1.1 CLI execution deferred to `v0.46.0-pre` (no `v0.45.2-pre`). |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew2` | — | released |
| `development` | — | released |

## Intent

**User story:** As a maintainer publishing a Jarvis release across 7 Marketplace extensions via OIDC, I want `release.yml` to skip versions already present on the VS Code Marketplace and retry transient publish timeouts/errors so a partial Marketplace outage can be completed cleanly by re-running the workflow without a PAT or a wasted version bump.<br>
**Scope:** The Marketplace publish steps in `.github/workflows/release.yml` (and any directly supporting script/spec/test artifacts) to check whether the target version is already published and retry transient failures.<br>
**Observable outcome:** Re-running `release.yml` after a partial Marketplace failure skips already-published extension versions, retries transient failures/timeouts, and publishes the remaining packages via OIDC to the matching channel (`--pre-release` for `-pre` tags, stable otherwise).

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 2770a4e4 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 0a521a92 |
| **Design Review** | Developer | Before implementing, at most three simpler alternatives (criterion: simplicity) are recorded in `### Design Review`, each with what it drops, or "none"; Architect decides each. | Architect | checked @ 9f92a0a8 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 0a521a92 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 0a521a92 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (CI-only Marketplace publish workflow and helper script; no user-facing surface or DOC_* Need affected) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 0a521a92 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 2cd6aa5c |

## Records

### Impact

Impact query: `get_need_links.py <id> --flat --depth 1 --direction both` on a fresh build for `REQ_REL_MKTPUBLISH`, `SPEC_REL_MKTPUBLISH`, `REQ_REL_CHANNEL`, `SPEC_REL_CHANNEL`; union of 13 IDs, all dispositioned below.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_REL_MKTPUBLISH`, `SPEC_REL_MKTPUBLISH` | modified, `approved` | Add skip-published, retry and continue-on-failure (AC-8..11 / AC-8..11); AC-1/AC-3 reworded to cover the script wrapper | 31d0e4b5 |
| `US_REL_MARKETPLACE` | modified, `approved` | New AC-5: a repeated run publishes only the missing versions | 31d0e4b5 |
| `REQ_REL_CHANNEL`, `SPEC_REL_CHANNEL` | unchanged | The channel flag is still passed to package and publish; the script forwards it unchanged (REQ AC-11 / SPEC AC-10 state it) | 31d0e4b5 |
| `SPEC_REL_RELEASEACTION` | modified, `approved` | Step 6 names the same-tag recovery (round 1 F1) | fd798c5f |
| `REQ_REL_RELEASEACTION` | unchanged | Release creation, verification and the order Release before publish are untouched on a first run | 31d0e4b5 |
| `REQ_REL_PKGCONTRACT`, `REQ_MOD_READINESS`, `SPEC_MOD_READINESS` | unchanged | VSIX naming and the seven-extension set do not change | 31d0e4b5 |
| `US_REL_PRERELEASE`, `US_REL_PRERELEASEOPTIN`, `DOC_GETTING_STARTED` | unchanged | User-facing channel behaviour is the same | 31d0e4b5 |
| `.github/workflows/release.yml`, new `scripts/marketplace-publish.mjs` | to implement | Seven publish steps call the script; header comment cites the Needs | n/a |
| `src/tests/release-oidc-publishing.test.ts`, `src/tests/release-channel.test.ts` | to update | They pin `vsce publish` in the step `run` text; the pin moves to the script call and the script is tested without network | n/a |
| `docs/Jarvis Contracts/release.md` | follow-up for PM | A one-line re-run instruction (re-run failed jobs for the same tag) belongs to the Release Contract, a process document outside this Change | n/a |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Skip, retry and failure live in one Node script, not in workflow shell | The workflow stays seven short steps, and the logic is testable offline like the release-notes script | 31d0e4b5 |
| Same-tag recovery reuses a published Release: a `find_release` step gates create and publish, `verify_release` always runs and also requires the seven asset names | Re-running the job re-enters the upload step, which would overwrite public assets (round 1 F1); this stays inside the Intent (clean re-run), so no scope change and no PM decision is needed in autonomous mode; the live OIDC check stays a release-time item for PM/User to decide (F3) | fd798c5f |
| The skip check ignores the channel | A Marketplace version is unique per extension, so any listing of the version means it is published | 31d0e4b5 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Version is read from the VSIX file name | One source already used by `--packagePath`; no manifest lookup | 31d0e4b5 |
| A failed `vsce show` means unknown, so publish proceeds | Publishing is the authority; a lookup outage must not block a release | 31d0e4b5 |
| Three attempts, pauses 15 s and 45 s, re-check before each retry | Covers a timeout after the Marketplace accepted the upload; the values are cheap to change | 31d0e4b5 |
| Publish steps use `!cancelled()` plus a Release-verified condition | One failed extension must not strand the rest, yet nothing publishes after a failed Release verification; the job still fails | 31d0e4b5 |
| No new Need and no change to the Release Contract | Existing Needs cover it; the re-run sentence is a Process follow-up for PM | 31d0e4b5 |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| One publish step that loops all seven VSIXs through the script, instead of seven steps | Per-extension step status in the Actions UI; one extension's failure no longer shows as its own red step (the script would still exit non-zero at the end) | rejected | Rejected: seven steps keep per-extension status and re-run visibility in the Actions UI; the repeated condition is a one-line cost. Developer rationale: Removes the repeated `!cancelled()` conditions and seven near-identical steps | n/a |
| No in-script retry: only skip-published plus continue-on-failure; a transient failure is fixed by re-running the workflow | Automatic retry of transient timeouts (REQ AC-9/10) and the re-check after a timeout that the Marketplace actually accepted | rejected | Rejected: retry is part of the Intent (transient publish timeouts) and the post-timeout re-check prevents a false failure. Developer rationale: Smallest script (no sleep/attempt logic or its tests) | n/a |
| No `vsce show` pre-check: publish always, treat an lready exists publish error as skipped | The up-front skip (REQ AC-8) and a clean log line; depends on matching vsce error text, which can change | rejected | Rejected: matching vsce error text is brittle; the explicit pre-check is the stable signal and a failed lookup still falls back to publish. Developer rationale: One vsce call instead of two, no JSON parsing | n/a |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github/workflows/release.yml` | change (Developer implements) | Seven `Publish … to Marketplace` steps call `node scripts/marketplace-publish.mjs` and get an `if` guard. Job, trigger, permissions, `CHANNEL_FLAG`, `env` and secrets stay untouched. The guard needs an `id` on the step that publishes the verified GitHub Release (`gh api … PATCH`), because `steps.<id>.conclusion` needs one and none exists today (only `create_release` has an id). | n/a |
| `scripts/marketplace-publish.mjs` (new) | change (Developer implements) | New tracked path: `git check-ignore -v` exits 1 for it and for `src/tests/marketplace-publish.test.ts`, so the managed `jarvis-*` rule does not hide them. `scripts/` is in no package `.vscodeignore` scope and ships in no VSIX. `eslint.config.js` lints only `src/**/*.ts` and `packages/*/src/**/*.ts`, so the `.mjs` has no lint gate; the test under `src/tests/` is its gate. | n/a |
| Tests pinned on the old publish steps | change (Developer, for the handoff) | Four pins break by design. (1) `release-notes-publication-system.test.ts` ("lets nothing bypass a failed step") requires no `if` on any step and no `cancelled()` in the file; narrow it to the seven publish steps. (2) The same file's `marketplace` filter and the `vsce publish --oidc … $CHANNEL_FLAG$` regex find nothing once the call moves. (3) `release-oidc-publishing.test.ts` and `release-channel.test.ts` filter `publishSteps` by `\bvsce publish\b` and assert seven steps, `--oidc`, `--packagePath` and a trailing `$CHANNEL_FLAG`. Re-point the filters to `marketplace-publish.mjs`, keep `$CHANNEL_FLAG` last in the `run` and no `env` block, and move the `--oidc` assertion to the script test. (4) The other release suites (`release-notes-publication*`, `extension-readiness-disclosure`, `docs-workflow`) pass unchanged on the baseline. | n/a |
| `package.json`, `package-lock.json`, `.vscodeignore`, `.gitignore`, `.vscode`, `docs.yml`, `test-environments` | none | The `vsce` devDependency stays `^4.1.1` (lock 4.1.1) and no packaging scope changes. `docs.yml` is untouched, and `release-channel` keeps the check that no other workflow publishes. `git diff ba0fad97 HEAD --stat` over `.github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt packages` is empty at this point (specs and Contract only). | 8d445fcf |
| Live `vsce show --json` shape on the CI version | open gap (Developer/Tester) | The Developer confirmed `versions[].version` with the local `@vscode/vsce` 3.7.1, but `npm ci` in CI installs 4.1.1 (the local `node_modules` is stale). My install of 4.1.1 did not complete here (registry unreachable), so the shape on 4.1.1 is unverified. The script's rule that a failed or unparsable `show` means unknown and publishes anyway keeps a mismatch from blocking a release. The first live run is the final proof. | n/a |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff ba0fad97 HEAD --stat -- .github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt packages`; `git check-ignore -v scripts/marketplace-publish.mjs src/tests/marketplace-publish.test.ts` | Empty diff; check-ignore exit 1 (not ignored) | 8d445fcf |
| Admin | `npm run lint`; `npx vitest run` on `release-oidc-publishing`, `release-channel`, `release-notes-publication-system`, `release-notes-publication`, `extension-readiness-disclosure`, `docs-workflow` (baseline before Implementation) | lint exit 0; 6 files, 104 tests pass | 8d445fcf |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/release-yml-idempotent-marketplace-publish.md --base ba0fad97` | Exit 1 only on AC-3 (`approved` Needs before Implementation), expected and not infrastructure | 8d445fcf |
| Developer | `npm run lint`, `npm run build`, `node packages/core/build.js`, strict Sphinx, `npx vitest run` on 4 release test files (88 passed) + `ahp-worker-stall.test.ts` (4 passed after bundle), live skip smoke (`0.44.0` exit 0), `check_contract_needs.py` | lint/build/Sphinx clean; release + worker tests pass; live skip exit 0; Needs gate exit 0 | 8181179b |
| Technical Writer | Grep sweep of `docs/user guides/`, `docs/userdocs/`, `packages/*/README.md`, `README.md`, `CONTRIBUTING.md` for `release.yml`, `marketplace-publish`, `vsce`, `OIDC`, `Marketplace`, `publish`, `REQ_REL_MKTPUBLISH`, `REQ_REL_*` | 0 user-facing doc references to Marketplace publish CI workflow/retries; `REQ_REL_MKTPUBLISH` not in any `DOC_*` Need; `DOC_GETTING_STARTED` (`REQ_REL_CHANNEL`) unchanged; `User Documentation` set to reasoned `n/a` | 89c90688 |
| Tester | Added adversarial offline checks in `src/tests/marketplace-publish.test.ts` (multi-VSIX glob rejection, `main()` skip/show-failure/listed-after-failure flows) and `--extension` ID to package pairing in `src/tests/release-oidc-publishing.test.ts`; ran `npm run lint && npm run build && npx vitest run src/tests --testTimeout=60000` | lint 0 errors/0 warnings; build exit 0; Vitest 132/132 files, 2185 passed, 3 skipped (60.08s). Live `@vscode/vsce` 4.1.1 `show --json` output shape and GitHub Actions OIDC publish/re-run are not run locally (first CI release run is the live proof). | 41127819 |
| Quality@Crew2 | Strict Sphinx from scratch; four declared Impact queries; MECE `same-document` and Trace `both`, depth 1, for all 13 dispositioned Needs; committed Needs gate; `npx --no-install vitest run src/tests/marketplace-publish.test.ts src/tests/release-channel.test.ts src/tests/release-oidc-publishing.test.ts src/tests/release-notes-publication-system.test.ts` | Passed: 13/13 dispositions, no structural graph findings, 89 tests. The getting-started Need has no same-document peers; graph checks do not prove semantic agreement or the real job rerun. | 865c495a |
| Quality@Crew2 | Extracted cached `@vscode/vsce` 4.1.1 and ran its `out/show.js` entry point with JSON enabled against the public Core listing; passed stdout through the repository parser. Reviewed upstream v3 `assets.ts` against the job's GitHub Release inputs. | Partial: 49 versions parsed and `0.44.0` matched. The exact show module was used with locally available dependencies, not the clean CI CLI. No OIDC publish or job rerun was executed. Upstream asset planning replaces existing matches by default and rejects overwrite on immutable releases. | 865c495a |
| Developer | `npx vitest run` on 5 release test files (101 passed), `npm run lint`, `npm run build`, strict Sphinx, `check_contract_needs.py` | all pass; Needs gate exit 0 | 51d13f93 |
| Tester | Added non-publishing same-tag recovery rehearsal in `src/tests/marketplace-publish.test.ts` evaluating exact `release.yml` `if:` expressions (with implicit `success()` semantics) alongside `main()` and `compareDraft`/`expectedAssets`; ran `npm run lint && npm run build`, full Vitest (`131 passed, 1 failed` due solely to initial rehearsal `evalCondition` missing implicit `success()`), and re-ran `npx vitest run src/tests/marketplace-publish.test.ts src/tests/release-notes-publication-system.test.ts src/tests/release-oidc-publishing.test.ts src/tests/release-channel.test.ts` | lint 0 errors/0 warnings; build exit 0; 4/4 release test files, 93 tests pass. First run publishes 6/7 past a `pim` failure; rerun skips `create_release` and `publish_release` (public assets untouched), verifies all 7 assets on `id=4242`, skips 6 extensions, and publishes only `pim` with `--pre-release`. Missing-asset, `publish_release`-failure, and `find_release`-error cases publish 0. Live GitHub Actions OIDC publish/rerun and CI `@vscode/vsce` 4.1.1 CLI execution are explicitly deferred to `v0.46.0-pre` (not run). | 7ae67d47 |

| Quality@Crew2 | `node packages/core/build.js`; `npx --no-install vitest run src/tests --testTimeout=60000`; committed Needs gate; direct `compareDraft` probe with one expected asset in `starter` state and size zero | Full suite passed (132 files, 2189 passed, 3 skipped); Needs gate passed. The verifier returned no differences for the incomplete asset. GitHub's REST release-assets documentation identifies empty `starter` assets as possible failed-upload leftovers. No live publish or job rerun was performed. | a7edcfeb |
| Developer | `npx vitest run` on 5 release test files (105 passed), `npm run lint`, `npm run build`, `check_contract_needs.py` | all pass; Needs gate exit 0 | 4abab090 |
| Tester | Round 2 F4 verification: reviewed `4abab090` (`state === 'uploaded'` and `Number.isFinite(size) && size > 0` with named `assets: incomplete` diagnostic) plus added `starter`/size-0 and `uploaded`/size-0 tests; ran `npm run lint && npm run build && npx vitest run src/tests --testTimeout=60000` | lint 0 errors/0 warnings; build exit 0; Vitest 132/132 files, 2191 passed, 3 skipped (65.72s). Live GitHub Actions OIDC publish/rerun and CI `@vscode/vsce` 4.1.1 CLI execution remain explicitly deferred to `v0.46.0-pre` (not run). | 4abab090 |
| Quality@Crew2 | Fresh strict Sphinx and four declared Impact queries; MECE `same-document` and Trace `both`, depth 1, for Marketplace requirement/specification and Release workflow specification; committed Needs gate; `npx --no-install vitest run src/tests/marketplace-publish.test.ts src/tests/release-notes-publication-system.test.ts` | Passed: 13/13 dispositions, no structural graph findings, 67 tests. Semantic review confirms that incomplete assets block the workflow and the specification points to the recovery gate. No workflow, script, or test changed after the recorded full suite. Live OIDC and CI CLI checks not run. | 0a521a92 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 2 — F4 | major | Architecture & Specification / Implementation / Acceptance Testing | Architect, then Developer and Tester | `resolved @ 4abab090`: Name-only verification accepted an empty `starter` asset. The verifier now requires each named VSIX to be uploaded and nonempty, names rejected assets, and the offline rehearsal confirms Marketplace is blocked without replacing public assets. | a7edcfeb |
| 2 — F5 | minor | Architecture & Specification | Architect | `resolved @ 7a34b9ed`: The stale two-term gate has been replaced by a reference to the same-tag recovery gate, in line with coding guideline 3. No workflow change was needed. | a7edcfeb |
| 1 — F1 | major | Architecture & Specification / Implementation | Architect, then Developer | `resolved @ 51d13f93`: The failed-job rerun previously re-entered the release action that replaces public assets by default. It now verifies and reuses an already-public release, preserving draft handling and leaving public assets in place. PM/User approved the lookup and seven-asset verification in K175 scope on 2026-12-23. | 865c495a |
| 1 — F2 | major | Architecture & Specification | Architect | `resolved @ fd798c5f`: The Marketplace specification now shows the workflow wrapper and its `--package-path`, with the direct `vsce` invocation documented as internal to the helper. | 865c495a |
| 1 — F3 | major | Acceptance Testing | Tester | `resolved @ 7ae67d47` for K175: The offline rehearsal covers same-tag recovery, preservation of public assets, and the original channel. PM/User explicitly deferred live OIDC publish/rerun and CI `@vscode/vsce` 4.1.1 CLI execution to `v0.46.0-pre` on 2026-12-23 (not run); do not cut `v0.45.2-pre`. The rehearsal and read-only 4.1.1 module check satisfy K175. | 865c495a |
| 3 | — | Final approval | Quality@Crew2 | Proceed to Integration & Closure. **USER REVIEW REQUIRED** at `v0.46.0-pre`: validate live OIDC publish/same-tag rerun and CI `@vscode/vsce` 4.1.1 CLI execution as agreed. | 0a521a92 |
