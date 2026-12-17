# Change Contract: list-actors-include-yaml

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-17<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-17 | 21:15 | Project Manager | Architect | User approved Contract release (autonomous mode) at 21:15 CET; handing off for Product Specification. |
| 2026-12-17 | 21:25 | Architect | Admin | Specified `includeYaml` in US_COM_FIND AC-3, REQ_COM_CAPABILITY AC-12/13 and SPEC_COM_TOOLS (raw `yaml` text read at call time, `yamlError`, local-only); no new Needs, no change to the default payload. |
| 2026-12-17 | 21:22 | Admin | Technical Writer | Infrastructure impact: none (runtime-registered tool, no manifest, packaging, ignore, setting or workflow change; baseline tests and lint green); documentation impact next. |
| 2026-12-17 | 21:30 | Technical Writer | Developer | Updated the `jarvis_listActors` row in `core.md` and `packages/core/README.md` for `includeYaml` per SPEC_COM_TOOLS; Developer should tell me if the implemented behavior or error wording differs. |
| 2026-12-17 | 21:40 | Developer | Tester | Implemented `includeYaml` as specified (1a9ea04f); wording in core.md and core README matches the behavior; Needs were already implemented, US_COM_FIND is not named in User validation (Quality). |
| 2026-12-17 | 21:35 | Tester | Quality | Test design complete: 14 requirement tests in `list-actors-include-yaml-requirements.test.ts`, mutation-checked, no finding. |
| 2026-12-17 | 22:13 | Quality | Project Manager | Quality Review `proceed` at c5d54e24; User accepted `US_COM_FIND` AC-3; ready for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved scope and local-only trust boundary for K134 (`includeYaml` on `jarvis_listActors`) and directed Contract preparation on `Crew1` on 2026-12-17 at 21:12 CET.

### Goal

Add an optional boolean parameter (`includeYaml`) to `jarvis_listActors` in `packages/core` (K134) so an Actor can opt in to receiving the full live `actor.yaml` content of every Actor in its own workspace without bloating routine `jarvis_listActors` calls or requiring external workspace scripts and generated cache files.

### Value

- Eliminates the need for local helper scripts and generated `.jarvis/state/` cache files when a routing or coordination Actor needs full `actor.yaml` details (contacts, addresses, extra metadata) across all Actors in its workspace.
- Keeps the default `jarvis_listActors` response slim (`name` and `summary` only) so routine discovery calls carry zero extra context overhead.
- Preserves cross-workspace trust boundaries by restricting `includeYaml: true` strictly to the calling Actor's local workspace.

### Scope

- **`jarvis_listActors` parameter & schema (`packages/core/src/engine/sessions/actorMessageTools.ts` and `ActorScanner` / wiring):**
  - Add an optional boolean parameter `includeYaml` to `jarvis_listActors` (`inputSchema` + allowed parameter list in `rejectUnexpectedArguments`; reject non-boolean values cleanly).
  - **Default (`includeYaml` omitted or `false`):** Keep existing behavior and payload shape completely unchanged (`name` and `summary` per Actor, plus `workspaces` when other workspaces are registered).
  - **Opt-in (`includeYaml: true`, local workspace only):** Include the live full content of each local Actor's `actor.yaml` alongside `name` and `summary` (handling unreadable/missing files gracefully without failing the whole listing, as specified by Architect).
  - **Local-only guard:** Reject combining `includeYaml: true` with `workspace` (cross-workspace calls) with a clear error message; cross-workspace `jarvis_listActors` remains `name` + `summary` only.
- **Specifications/Needs, tests, and documentation:** Update active specifications/Needs (`US_COM_FIND` / `REQ_ACTOR_LISTTOOL` / `SPEC_COM_TOOLS` / `SPEC_ACTOR_LISTTOOL` as affected), automated unit and requirement-level tests, and user-facing documentation (`docs/user guides/core.md`, `packages/core/README.md`).
- **Scope boundary:** Touches only `packages/core` (no changes to `packages/pim`, `packages/pim-outlook-com`, `packages/flow`, `packages/kanban`, `packages/recorder`, `packages/mcp`, or `actor.schema.json`); no changes to cross-workspace transport/registry.

### Observable Outcome

- `jarvis_listActors({})` and `jarvis_listActors({ includeYaml: false })` return the exact existing slim payload (`name` and `summary`, no `actor.yaml` content).
- `jarvis_listActors({ includeYaml: true })` returns each local Actor's full live `actor.yaml` content alongside `name` and `summary`.
- `jarvis_listActors({ workspace: "<other>", includeYaml: true })` and non-boolean `includeYaml` inputs are rejected with clear error messages; `jarvis_listActors({ workspace: "<other>" })` continues to work unchanged.
- Automated tests (unit and requirement-level), zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-17 21:15 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/list-actors-include-yaml`; squash-integrated into `development` at `a08897e6`; the branch is retained | merged a08897e6 |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete: 14 requirement tests, mutation-checked; no finding |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | complete |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted |
| Closure | yes | Project Manager | Final outcome, integration commit `a08897e6`, and contract statistics (`.syspilot/stats/list-actors-include-yaml-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `list-actors-include-yaml` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `list-actors-include-yaml`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/list-actors-include-yaml` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `list-actors-include-yaml`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: this Change touches only `packages/core` (`jarvis_listActors`) and does not interact with Outlook COM | not applicable: this Change touches only `packages/core` (`jarvis_listActors`) and does not interact with Outlook COM |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | not applicable: `jarvis_listActors` behavior is fully exercised via unit, requirement-level, and AHP tool-handler tests without an interactive Extension Development Host | not applicable: `jarvis_listActors` behavior is fully exercised via unit, requirement-level, and AHP tool-handler tests without an interactive Extension Development Host |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py US_COM_FIND`; both directions; depth 2.

| Artifact | Change | Rationale |
|---|---|---|
| US_COM_FIND | modified | AC-3 added: on request the full definition of every Actor of the own workspace; default and other workspaces stay name and description only (outcome only) |
| REQ_COM_CAPABILITY | modified | AC-12 (`includeYaml` opt-in, default unchanged, unreadable file does not fail the listing) and AC-13 (non-boolean and `includeYaml: true` with `workspace` rejected before any read) |
| SPEC_COM_TOOLS | modified | `jarvis_listActors` bullet (`yaml` raw text read at call time, `yamlError`, validation, tool description); allowed parameters in the strict-validation text and AC-9; new AC-11 to AC-13 |
| REQ_ENG_ACTORLIST, SPEC_ENG_ACTORLIST | modified (wording) | "name and summary only" became "by default" in `REQ_ENG_ACTORLIST` AC-1 and the `SPEC_ENG_API` paragraph; `JarvisCoreApi.listActors()` itself is unchanged |
| REQ_ACTOR_ADDRESS, SPEC_ACTOR_ADDRESS | no change | Entry `name` forms unchanged |
| REQ_MSG_WSREGISTRY, SPEC_MSG_WSREGISTRY | no change | Cross-workspace listing and registry unchanged; `includeYaml` is refused there |
| REQ_MSG_MCPSERVER, US_MSG_MCPSERVER | no change | The find tool is not offered through MCP |
| Other query IDs (journeys, REQ_COM_*, REQ_MSG_*, REQ_RES_TOOLS, SPEC_COM_*, SPEC_MSG_*, SPEC_RES_TOOLS, US_*, REQ_KAN_DISCOVER, MOD_MESSAGING, ROOT_JARVIS) | no change | Consume the tool or its neighbours; default result, message flow and `actor.schema.json` untouched. Note: the Contract named `REQ_ACTOR_LISTTOOL` and `SPEC_ACTOR_LISTTOOL`; neither exists, the home is `REQ_COM_CAPABILITY` / `SPEC_COM_TOOLS` |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| `yaml` is the unparsed file text, key `yaml` per entry | Keeps comments and every extra property, no schema to maintain, and "full live content" holds by construction |
| Read at call time, not from the scan cache | The scan runs every 2 minutes; a cache would show stale contact data |
| Unreadable file: `yamlError` (short reason, no path) on that entry, listing continues | One broken file must not hide the other Actors; the path stays out of the model context |
| Non-boolean and `includeYaml: true` + `workspace` rejected before any scan or read | Local-only trust boundary; same early-reject pattern as unexpected keys. `includeYaml: false` with `workspace` is accepted (neutral value counts as unset) |
| No size cap | `actor.yaml` is small and the call is opt-in; a cap is the cheap later fix if an Actor file grows |
| No change to the default payload | REQ AC-12 and SPEC AC-11 pin it as identical, `workspaces` included |
| Checks | Strict Sphinx build (`-W --keep-going -E`) clean; three spec vitest files pass (24 tests); revised Needs stay `implemented`; no new Needs |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Build, packaging, manifest (`packages/core`, `release.yml`) | None: `jarvis_listActors` is registered at runtime (`TOOL_FIND` in `actorMessageTools.ts`), not in `package.json` `languageModelTools`; the change is a new optional argument in existing core source, so no new file, dependency, package or build step | No action. `git diff eeffe405 e2e6f550 --stat -- .github .gitignore packages scripts` is empty |
| `.gitignore`, provisioning, settings, CI | None: no new tracked path, setting or workflow change | No action |
| Test tooling and baseline | None: existing vitest setup and mocks suffice | Baseline @ e2e6f550: `ahp-interface-surface`, `actor-message-tools`, `manifest-invariant` pass (43 tests); `npm run lint` 0 warnings. Developer extends `actor-message-tools.test.ts` |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Reading and error note | Local entries read `ActorEntry.id` from disk per call in parallel; a failed read gives `yamlError` with the error code only | Use the scan cache | SPEC_COM_TOOLS: current text, no file path leaked, other entries unaffected |
| Validation order | Unexpected-key, boolean and `workspace` checks run before any scan or read | Check after scan | SPEC_COM_TOOLS AC-13 |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/sessions/actorMessageTools.ts` | `includeYaml` in schema, description and handler | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ 1a9ea04f: 1653 passed, 3 skipped; `npm run lint`: 0 warnings |
| `src/tests/actor-message-tools.test.ts` | Tests for yaml text, `yamlError`, `false` unchanged, non-boolean and workspace rejection, schema properties | same run |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Byte-exact current `yaml` (comments, CRLF, unicode, no final newline), change after scan visible; default and `false` byte-identical with `workspaces`; `true` keeps `workspaces` | system | REQ_COM_CAPABILITY AC-12, SPEC_COM_TOOLS AC-11 | `src/tests/list-actors-include-yaml-requirements.test.ts` |
| Missing file and directory in place of the file give `yamlError` without path, other entries keep `yaml` | system | REQ_COM_CAPABILITY AC-12, SPEC_COM_TOOLS AC-12 | same file |
| Non-boolean values (string, 0, 1, empty string, array, object, null) and unexpected key rejected naming `includeYaml`; `true` with `workspace` rejected before resolve or scan; `false` with `workspace` still works | system | REQ_COM_CAPABILITY AC-13, SPEC_COM_TOOLS AC-13 | same file |

Mutation checks (workspace guard removed, `null` accepted, error message instead of code) are each caught. Observation, no finding: `workspace: ""` with `includeYaml: true` counts as no workspace and lists local Actors. Host tests not applicable (no Resource).

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Tool table row now lists `includeYaml?`: full live `actor.yaml` text, local workspace only, `yamlError` per Actor | Matches `SPEC_COM_TOOLS`; re-check against the Developer's handoff |
| `packages/core/README.md` | Tool table row now lists `includeYaml?` | Same |
| `README.md`, `getting-started.md`, `mcp.md`, `packages/mcp/README.md` | None: they name the tool without its parameters or state the default slim result, which is unchanged | Reviewed |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `c5d54e24`. Code, the three changed Needs, the two guides and the tests agree: `includeYaml` is read at call time, failures give `yamlError` without a path, validation runs before any scan or read, and the default payload is unchanged. Build, lint, 1667 tests, strict docs build and seven VSIXs pass in a fresh clone. The Needs gate exits 1 only because `US_COM_FIND` is not yet named in User Validation; it is named when the User decides.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE, same-document | `US_COM_FIND`, `REQ_COM_CAPABILITY`, `SPEC_COM_TOOLS` (6, 10 and 9 peers) | `analyze_mece.py <ID> --scope same-document` on the built Needs of the fresh clone at `c5d54e24`; new AC-3, AC-12/13 and AC-11 to AC-13 read against their peers | No script findings; no overlap or contradiction with the other tool criteria (strict-key list and AC-9 name `includeYaml`) | Script output is structural; semantic reading covered the changed criteria and the modified peers only |
| Trace, both directions, depth 2 | `US_COM_FIND`, `REQ_COM_CAPABILITY`, `SPEC_COM_TOOLS` | `analyze_trace.py <ID> --direction both --depth 2` (50, 49 and 66 neighbours), no unresolved targets; neighbours read: `REQ_ENG_ACTORLIST`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_API`, `REQ_ACTOR_ADDRESS`, `REQ_MSG_WSREGISTRY`; grep of the other docs for "name and summary" | No script findings; the two wording changes (`by default`) are the only other statements that described the old result | Link semantics read for the changed Needs only |
| Code and test review | `actorMessageTools.ts`, `actor-message-tools.test.ts`, `list-actors-include-yaml-requirements.test.ts` | Diff against `952db202` read against `SPEC_COM_TOOLS`; independent run of the real handler on a temporary two-Actor workspace (default, `true` with one unreadable file, `"yes"`, `true` with `workspace`) | None. Observations: `workspace: ""` with `includeYaml: true` counts as no workspace (Tester); the scan itself is replaced by a fake cache in tests, the file reads are real | A live `jarvis_listActors` call needs an installed build; none was made |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `list-actors-include-yaml`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `list-actors-include-yaml`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Fresh clone of `c5d54e24` (two token-free npmrc files for `npm ci`) | `npm ci`; `npm run compile:packages`; `npm run lint` | pass, 0 warnings |
| Seven VSIXs (`core`, `pim`, `pim-outlook-com`, `recorder`, `mcp`, `flow`, `kanban`) | `vsce package` per package @ `c5d54e24` | pass |
| Full suite | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ `c5d54e24` | pass: 107 files, 1667 passed, 3 skipped |
| Strict documentation build | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` @ `c5d54e24` | pass |
| Needs gate | `scripts\check_contract_needs.py --base 0c092224^` @ `c5d54e24` | exit 1: `US_COM_FIND` not named in User Validation (named when the User decides); no other finding |
| Host tests | `hw-edh` not applicable per `Resources` | not run |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/list-actors-include-yaml`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

None

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Presented the outcome of `US_COM_FIND` AC-3 with the real tool handler on a temporary workspace: default result unchanged; `includeYaml: true` adds the file text and `yamlError` for an unreadable file; a non-boolean value and `true` with `workspace` are rejected | User accepted without remarks | 2026-12-17 |

**Decision:** accepted

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `list-actors-include-yaml`, and integrates `feature/list-actors-include-yaml`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/list-actors-include-yaml` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/list-actors-include-yaml`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/list-actors-include-yaml` into `development`.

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

**Final outcome:** Quality `proceed` at `c5d54e24`, User accepted `US_COM_FIND` AC-3 (2026-12-17 22:13 CET); squash-integrated into `development` at `a08897e6` (feature branch `feature/list-actors-include-yaml` retained); contract statistics recorded at `.syspilot/stats/list-actors-include-yaml-stat.md`.
