# Change Contract: flow-chord-dynamic-radius

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-08<br>
- **Operation Mode**: **unattended** - the user is away. When unsure, the actor flags `USER REVIEW REQUIRED` in this document, takes the simplest KISS path that is cheapest to reverse or amend, and keeps the change moving. The PM reviews flagged points once reachable again; decision ownership remains with the actor that made the decision.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-08 | 23:38 | Project Manager | Architect@Crew1 | User approved Contract release for K94 in unattended mode (2026-12-08 23:37 CET); `Crew1` held via Resource Mutex. Determine specification impact and update Needs before handing on. |
| 2026-12-08 | 23:42 | Architect@Crew1 | Developer@Crew1 | Updated `US_FLOW_CHORDVIEW` (AC-9), `REQ_FLOW_CHORDVIEW` (AC-7), and `SPEC_FLOW_CHORDRENDER` (AC-6, AC-7) for dynamic angle-aware `outerRadius`, `MIN_RADIUS=60` floor, ellipsis truncation, resize re-render, and pure `chordLayout.ts` helper; strict Sphinx (0 warnings) and 28/28 spec tests pass. |
| 2026-12-08 | 23:47 | Developer@Crew1 | Admin@Crew1 | Implemented pure angle-aware chord layout, Canvas/fallback text measurement, minimum-radius ellipsis fallback, full-name tooltip preservation, and resize re-render. Direct webview type-check and 37 affected Flow tests pass; full suite 1,276/1,276, all package compiles and six VSIXs pass. Infrastructure review is next. |
| 2026-12-08 | 23:50 | Admin@Crew1 | Tester@Crew1 | Confirmed no repository, build, webview bundling, VSIX packaging, `.gitignore`, or CI workflow changes are required (`tsc -p packages/flow/webview`, `npm --workspace packages/flow run bundle`, `vsce ls`, and 14/14 Flow chord tests verified). |
| 2026-12-08 | 23:52 | Tester@Crew1 | Technical Writer@Crew1 | Added multi-angle wide/narrow layout coverage and `AC_FLOW_VIEW_JOURNEY` step 5. Focused Flow tests pass 22/22, spec suites pass 28/28, strict Sphinx passes, and removing the measured-width margin is caught. Test design is complete; Documentation impact remains open. |
| 2026-12-08 | 23:55 | Technical Writer@Crew1 | Quality@Crew1 | Updated `docs/user guides/flow.md` and `packages/flow/README.md` to document dynamic ring scaling, narrow-pane `…` label shortening, and full-name hover tooltips; `docs/build.ps1 -Clean` passed (0 warnings). Handing over for Quality review and test execution. |
| 2026-12-08 | 23:57 | Quality@Crew1 | Architect@Crew1 | Targeted tests, strict docs and all six VSIX pass. Independent browser and fixture checks found a font-metrics mismatch, broken character boundaries, and an obsolete fixture path for the new validation step. User Validation remains pending. |
| 2026-12-08 | 23:59 | Architect@Crew1 | Developer@Crew1 | Updated `REQ_FLOW_CHORDVIEW` (AC-7) and `SPEC_FLOW_CHORDRENDER` (AC-6, AC-7) for F1 (measure rendered SVG font/extents matching inherited `--vscode-font-family`) and F2 (grapheme-cluster-safe ellipsis truncation via `Intl.Segmenter` / code-point fallback); strict Sphinx (0 warnings) and 28/28 spec tests pass. |
| 2026-12-09 | 00:02 | Developer@Crew1 | Quality@Crew1 | Implemented F1/F2: hidden SVG-probe measurement with glyph bounding-box max, resolved SVG font Canvas fallback, and grapheme/code-point-safe truncation. Focused F1/F2 18/18, affected Flow 41/41, full suite 1,280/1,280, direct webview type-check and bundle pass. F3 fixture setup remains open for its owner. |
| 2026-12-09 | 00:05 | Quality@Crew1 | Architect@Crew1 | Confirmed F1 and the primary segmentation path. The specified code-point fallback still splits a combining sequence; F3 fixture setup is unchanged. User Validation remains pending. |
| 2026-12-09 | 00:06 | Architect@Crew1 | Developer@Crew1 | Removed the contradictory `[...fullText]` fallback from `SPEC_FLOW_CHORDRENDER` so truncation uses `Intl.Segmenter(undefined, { granularity: 'grapheme' })` directly (guaranteed in VS Code/Chromium/Node); strict Sphinx (0 warnings) and 28/28 spec tests pass. |
| 2026-12-09 | 00:08 | Developer@Crew1 | Quality@Crew1 | Removed the unsafe code-point fallback from `chordLayout.ts`; grapheme segmentation is now the sole truncation path and combining/surrogate boundary tests pass. Focused 28/28, direct webview type-check and bundle pass. F3 remains open for its owner. |
| 2026-12-09 | 00:09 | Quality@Crew1 | Tester@Crew1 | Independently verified F2: the sole truncation path preserves whole graphemes. F1 is verified; F3's obsolete fixture setup is the only open finding. User Validation remains pending. |
| 2026-12-09 | 00:11 | Tester@Crew1 | Quality@Crew1 | Resolved F3: the Flow journey now materializes legacy arrays as current per-message `archive/` files and supplies a tracked two-file qualified-label fixture. The production archive reader observes `Project Manager:syspilot` and `TestTarget` with two edges; focused reader/Flow/spec tests pass 45/45 and strict Sphinx passes. |
| 2026-12-09 | 00:14 | Quality@Crew1 | Tester@Crew1 | Verified the new qualified-label fixture and wide/narrow/wide renderer behavior. The revised shared setup still fails for the legacy arrays in PowerShell 7.7, so F3 remains open and User Validation stays pending. |
| 2026-12-09 | 00:16 | Tester@Crew1 | Quality@Crew1 | Replaced timestamp-derived filenames with zero-padded fixture indices, preserving source order for Flow's filename-sorted cap and avoiding PowerShell 7.7 `DateTime.Replace()` failure. The corrected command materializes all 6 sample entries with intact payloads; focused tests and strict Sphinx remain passing. |
| 2026-12-09 | 00:18 | Quality@Crew1 | User | Independently verified both fixture conversions through the production reader. Quality records `proceed` with no open findings. Direct User Validation is pending in unattended mode. |
| 2026-12-09 | 22:38 | Quality@Crew1 | Project Manager | User accepted the changed Flow label behavior after trying it in the isolated Extension Development Host. Integration and closure remain pending. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved Option 1 (dynamic `outerRadius` with `minRadius` floor and ellipsis fallback, full name in tooltip) on 2026-12-08 and authorized starting K94 in unattended mode including Contract release on 2026-12-08 23:37 CET.

### Goal

Replace the hardcoded `60px` outer margin (`outerRadius = Math.min(width, height) * 0.5 - 60`) in the Jarvis Flow chord diagram (`packages/flow/webview/chord.ts`) with a dynamically computed `outerRadius` derived from measured radial label widths (ideally angle-aware X/Y extents), bounded by a sensible `minRadius` floor and an ellipsis truncation fallback for narrow panes, while preserving the full actor name in the tooltip.

### Value

Prevents long radial actor labels (such as cross-workspace names like `Project Manager:syspilot` or multi-word actor names) from being clipped by the SVG `viewBox` in the Flow webview, while keeping the chord diagram usable in narrow panes.

### Scope

- Included: `packages/flow/webview/chord.ts` (and any supporting helper/layout logic in `packages/flow/`), affected product specifications/Needs for Flow, affected unit and requirement-level tests, packaging verification, and affected user-facing documentation if any describes Flow chord label rendering.
- Excluded: Flow data collection, message-log format, Time Lens behavior, and non-Flow packages.

### Observable Outcome

- In `packages/flow/webview/chord.ts`, `outerRadius` adapts dynamically to measured label widths so long radial actor labels fit within the SVG `viewBox` without clipping whenever the viewport permits.
- When the pane is too narrow to fit full labels without shrinking the chord below a sensible `minRadius` floor, labels truncate cleanly with an ellipsis while the arc tooltip continues to display the full actor name.
- Strict Sphinx build, affected unit/system tests, and clean-tree 6-VSIX packaging pass with zero regressions.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved (User 2026-12-08) | approved |
| Contract release | yes | User | User authorized starting K94 in unattended mode including Contract release (2026-12-08 23:37 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/flow-chord-dynamic-radius`; squash-integrated into `development` at closure; the branch is retained | complete |
| Product specification | yes | Architect | `US_FLOW_CHORDVIEW` (AC-9), `REQ_FLOW_CHORDVIEW` (AC-7), `SPEC_FLOW_CHORDRENDER` (AC-6, AC-7) updated; strict Sphinx (0 warnings) and 28/28 spec tests pass | complete |
| Infrastructure impact | yes | Admin | Confirmed directly against `packages/flow/{package.json,build.js,webview-build.js,.vscodeignore,tsconfig.json,webview/tsconfig.json}`, `.gitignore`, and `.github/workflows/{release,docs}.yml`: no infrastructure file changes required (`tsc -p packages/flow/webview`, `npm --workspace packages/flow run bundle`, `npx vsce ls --no-dependencies`, and 14/14 Flow chord tests verified) | complete |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/flow.md` and `packages/flow/README.md`; `docs/build.ps1 -Clean` passed (0 warnings) | complete |
| Implementation and unit verification | yes | Developer | Pure angle-aware layout plus rendered-font extents and grapheme-safe truncation; 18 focused, 41 affected Flow and 1,280/1,280 full tests pass; direct type-check/bundle and all six VSIXs pass | complete |
| Test design | yes | Tester | Pure angle-aware layout, webview tooltip/resize integration and `AC_FLOW_VIEW_JOURNEY` step 5 trace the changed Flow story/requirements/spec; 22 focused and 28 spec tests pass, and the label-width mutation is caught | complete |
| Quality review and test execution | yes | Quality | `proceed`: label bounds and graphemes verified, both fixture conversions pass through the production reader, no open findings | proceed |
| User validation | yes | User | User accepted the changed Flow label behavior after trying it in the isolated Extension Development Host on 2026-12-09 | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | complete |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `flow-chord-dynamic-radius` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire `development` or `Crew1`. Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Acquired for `flow-chord-dynamic-radius`. Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/flow-chord-dynamic-radius` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `flow-chord-dynamic-radius`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: Flow webview change does not touch Outlook COM/MAPI |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: Flow webview change does not require Windows Sandbox |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `flow-chord-dynamic-radius` before any EDH run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `flow-chord-dynamic-radius`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `REQ_FLOW_CHORDVIEW` and `SPEC_FLOW_CHORDRENDER`; `direction=both`; `depth=2` (`python .github/skills/syspilot.impact-python/scripts/get_need_links.py <ID> --direction both --depth 2 --flat`)

| Artifact | Change | Rationale |
|---|---|---|
| `US_FLOW_CHORDVIEW` (`docs/userstories/us_flow.rst`) | modified | Added pure observable L0 AC-9 covering non-clipping actor labels when space permits and ellipsis shortening with full-name hover in narrow panes. |
| `REQ_FLOW_CHORDVIEW` (`docs/requirements/req_flow.rst`) | modified | Added L1 AC-7 specifying dynamic `outerRadius` from measured radial label widths/angles, minimum radius floor, ellipsis truncation fallback, full actor name in node tooltip, and resize recomputation. |
| `SPEC_FLOW_CHORDRENDER` (`docs/design/spec_flow.rst`) | modified | Added dynamic layout specification, pure `packages/flow/webview/chordLayout.ts` helper contract, Canvas 2D measurement + fallback, `window` `resize` re-render, and AC-6/AC-7. |
| `AC_FLOW_VIEW_JOURNEY` (`docs/acceptance/ac_flow.rst`) | no change | Existing manual chord journey remains valid; Tester decides whether to add or extend acceptance validation steps for narrow-pane label fitting. |
| `AC_FLOW_LENS_JOURNEY` (`docs/acceptance/ac_flow.rst`) | no change | Covers Time Lens scrubbing and fade, out of scope for K94. |
| `MOD_FLOW` | no change | Module boundary and responsibilities unchanged. |
| `REQ_CFG_FIXEDPATHS` | no change | Fixed path configuration is unaffected by chord layout geometry. |
| `REQ_EXP_TREEVIEW` | no change | Explorer sidebar is unaffected. |
| `REQ_FLOW_ACTORCLICK` | no change | Clicking a node arc still posts the full `nodes[d.index]` name; unaffected. |
| `REQ_FLOW_DATASOURCE` | no change | Message-log parsing and `FlowData` schema are excluded by scope. |
| `REQ_FLOW_LOADMORE` | no change | History cap expansion is unaffected. |
| `REQ_FLOW_PACKAGE` | no change | Extension packaging manifest and VSIX layout unchanged (esbuild bundles `chordLayout.ts` into existing `out/webview/chord.js`). |
| `REQ_FLOW_TIMELENS` | no change | Time Lens behavior is excluded by scope. |
| `REQ_FLOW_WEBVIEWPANEL` | no change | Webview panel hosting and CSP are unaffected. |
| `REQ_MSG_AUDITLOG` | no change | Message audit log format is excluded by scope. |
| `REQ_MSG_EDITORPLACEMENT` | no change | Editor placement is unaffected. |
| `REQ_MSG_LOGSETTING` | no change | Log setting is unaffected. |
| `SPEC_COM_OPEN` | no change | Opening actor sessions is unaffected. |
| `SPEC_FLOW_ACTORCLICK` | no change | `actorClick` message payload still uses full actor name; unaffected. |
| `SPEC_FLOW_DATASERVICE` | no change | Data service is excluded by scope. |
| `SPEC_FLOW_LOADMORE` | no change | Load-more protocol is unaffected. |
| `SPEC_FLOW_LOGVIEWER` | no change | Log viewer webview is unaffected. |
| `SPEC_FLOW_TIMELENS` | no change | Time Lens slider logic is excluded by scope. |
| `SPEC_FLOW_WEBVIEW` | no change | Webview HTML shell and message protocol are unaffected. |
| `SPEC_MSG_EDITORPLACEMENT` | no change | Editor placement spec is unaffected. |
| `US_COM_SEND` | no change | Messaging send story is unaffected. |
| `US_EXP_SIDEBAR` | no change | Explorer sidebar story is unaffected. |
| `US_FLOW_LOGVIEWER` | no change | Log viewer story is unaffected. |
| `US_MSG_EDITORPLACEMENT` | no change | Editor placement story is unaffected. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Pure DOM-free layout helper `packages/flow/webview/chordLayout.ts` | Extracting `computeChordLayout` into a pure module lets Vitest verify angle-aware radius math, `minRadius` clamping, and ellipsis truncation directly without a real browser layout engine, while esbuild bundles it automatically into `out/webview/chord.js` (`packages/flow/webview-build.js`). |
| Compute `d3.chord()` before `outerRadius` | `d3.chord()` depends only on `matrix` (not radius), so every node's exact mid-angle `θ = (startAngle + endAngle) / 2` is available before sizing the ring. |
| **USER REVIEW REQUIRED** — Visual layout constants (`MIN_RADIUS = 60`, `EDGE_PADDING = 8`, `LABEL_GAP = 8`, `LABEL_HALF_HEIGHT = 7`, `RING_THICKNESS = 20`) and `window` `resize` re-render | Unattended KISS defaults chosen for easy reversal/tuning: `MIN_RADIUS = 60` keeps the ring readable (`innerRadius = 40`) in narrow panes while still leaving room for truncated labels; `window` `resize` re-render keeps layout accurate when panes are resized. |
| Strict Sphinx build & ontology/schema check | `python -m sphinx -b html -W --keep-going -E docs docs/_build/html`: 0 warnings, schema validation passed (`module_lacks_root`, `story_lacks_module`, `ac_lacks_validates` passed). |
| Specification format, L0 persona/AC, and settled-spec tests | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts`: 3 files, 28/28 passed. |
| Quality return F1 & F2 specification updates | Updated `REQ_FLOW_CHORDVIEW` AC-7 (character-boundary truncation) and `SPEC_FLOW_CHORDRENDER` Description + AC-6/AC-7: prefer SVG `<text>` measurement at `11px` (`Math.max(getComputedTextLength(), getBBox().width)`) inside the target SVG (falling back to Canvas 2D with SVG computed `fontStyle`/`fontWeight`/`fontFamily` + bounding-box extents, then `text.length * 6.6`), and truncate on grapheme cluster boundaries using `new Intl.Segmenter(undefined, { granularity: 'grapheme' })` directly (dropped the `[...fullText]` fallback because plain code-point iteration splits combining sequences and `Intl.Segmenter` is standard across all supported VS Code/Chromium/Node runtimes). Re-verified strict Sphinx (0 warnings) and 28/28 spec tests. |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `packages/flow/webview-build.js`, `packages/flow/build.js`, `packages/flow/package.json` | Not affected | `webview-build.js` bundles `webview/chord.ts` with `bundle: true` (`format: 'iife'`, `platform: 'browser'`) into `out/webview/chord.js`, automatically inlining `webview/chordLayout.ts` without a new entry point or third-party dependency. Verified via `npm --workspace packages/flow run compile` and `npm --workspace packages/flow run bundle` (`out/webview/chord.js` 116.6 KB). |
| `packages/flow/webview/tsconfig.json`, `packages/flow/tsconfig.json`, test tooling (`vitest.config.ts`) | Not affected | `packages/flow/webview/tsconfig.json` includes `*.ts`, covering `chordLayout.ts` without config edits (`npx tsc -p packages/flow/webview` exit 0); Vitest imports `packages/flow/webview/chordLayout.ts` directly (`npx vitest run src/tests/flow-chord-layout.test.ts src/tests/flow-webview-chord.test.ts`: 14/14 pass). |
| `packages/flow/.vscodeignore`, `.gitignore` | Not affected | `packages/flow/.vscodeignore` excludes raw `webview/**` sources while shipping compiled `out/webview/chord.js` (verified via `npx vsce ls --no-dependencies` in `packages/flow`); `.gitignore` requires no new ignore rules as no new runtime paths or build outputs were introduced. |
| `.github/workflows/release.yml`, `.github/workflows/docs.yml` | Not affected | `release.yml` packages `packages/flow` via `npx vsce package --no-dependencies $CHANNEL_FLAG` (triggering `vscode:prepublish` -> `npm run compile && npm run bundle`) and publishes via OIDC; `docs.yml` builds strict Sphinx HTML. Neither workflow requires modification. |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Dynamic radius geometry | Pure `computeChordLayout` helper using each chord group's measured width and mid-angle | Hardcoded margin; longest-label-only scalar margin | The helper follows the specified X/Y projected bounds, floors at viewport-clamped 60px, and is directly unit-testable without DOM geometry. |
| Measurement and refresh | Hidden SVG `<text>` probe at `11px` using max of computed length and glyph bounding-box width; Canvas with resolved SVG font and extents, then text-length fallback; re-render on `window.resize` | Canvas-only fixed `sans-serif`; one-time viewport measurement | The primary path matches inherited webview font and overhangs, Canvas remains a browser fallback with the same resolved font, and resize recomputes both radius and truncation. |
| Character-safe shortening | Grapheme clusters via `Intl.Segmenter` as the sole path | UTF-16 code-unit slicing; Unicode code-point iteration | Supported VS Code, Chromium and Node runtimes provide `Intl.Segmenter`; truncation cannot leave an unpaired surrogate or split a combining sequence while retaining full metadata. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/flow/webview/chordLayout.ts` | Added pure angle-aware radius and grapheme-safe ellipsis layout returning full/truncated label metadata | `flow-chord-layout.test.ts`: 8/8 pass |
| `packages/flow/webview/chord.ts` | Uses the helper after `d3.chord()`, measures SVG-rendered extents with a resolved-font Canvas fallback, renders truncated text, preserves full tooltip/click names, and re-renders on resize | `flow-webview-chord.test.ts`: 10/10 pass; direct TypeScript check and webview bundle pass |
| `src/tests/flow-chord-layout.test.ts`, `src/tests/flow-webview-chord.test.ts` | Added geometry, font-extents, surrogate, combining, integration tooltip and resize coverage | Affected Flow set: 41/41; full suite: 1,280/1,280 |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Angle-aware radial X/Y bounds shrink the radius from measured label width; the minimum floor and inner-ring thickness remain non-negative | system (pure layout) | `REQ_FLOW_CHORDVIEW` AC-7, `SPEC_FLOW_CHORDRENDER` AC-6 | `src/tests/flow-chord-layout.test.ts` |
| Multiple labels at different angles choose the most restrictive bound, and wide/narrow layout calls preserve full names while truncating only rendered text | system (pure layout) | `US_FLOW_CHORDVIEW` AC-9, `REQ_FLOW_CHORDVIEW` AC-7, `SPEC_FLOW_CHORDRENDER` AC-6 | `src/tests/flow-chord-layout.test.ts` |
| Extremely narrow panes truncate with an ellipsis when possible, use an empty label only when even `…` cannot fit, and keep the ring inside the viewport | system (boundary) | `REQ_FLOW_CHORDVIEW` AC-7, `SPEC_FLOW_CHORDRENDER` AC-6 | `src/tests/flow-chord-layout.test.ts` |
| Chord rendering uses layout text, preserves the full actor name in the arc tooltip, keeps click identity unchanged, and re-renders on `resize` | system (webview integration) | `US_FLOW_CHORDVIEW` AC-9, `SPEC_FLOW_CHORDRENDER` AC-6/AC-7, `REQ_FLOW_CHORDVIEW` AC-7 | `src/tests/flow-webview-chord.test.ts` |
| Live journey observes a qualified long name in wide, narrow and re-widened panes with full-name hover and automatic resize update | validation | `US_FLOW_CHORDVIEW` AC-9, `AC_FLOW_VIEW_JOURNEY` step 5 | `docs/acceptance/ac_flow.rst` |

**Method:** `computeChordLayout` is tested as a DOM-free pure function with deterministic text measurement across horizontal, diagonal, minimum-radius, zero-space and multi-label viewports. The fake-DOM webview test anchors tooltip/click/resize integration without a browser. The manual journey owns actual VS Code pane geometry and SVG clipping/hover observation.

**Validation procedure:** Load a Flow fixture containing `Project Manager:syspilot`; open the diagram wide and verify the full radial label fits; narrow the pane until truncation appears and verify the full actor remains on hover; widen it and verify the full label returns automatically, without reopening or manual refresh.

**Limits:** Pure layout tests use deterministic text widths and cannot prove Canvas font metrics or browser hit-testing. `AC_FLOW_VIEW_JOURNEY` step 5 is required for actual SVG clipping, hover, pane width and resize behavior.

**Evidence:** Focused Flow and spec runs pass 22/22 and 28/28 respectively, with strict Sphinx at 0 warnings. A throwaway mutation removing measured label width from the radius cap failed the multi-angle layout test, after which production source was restored.

**F3 resolution evidence:** `src/tests/message-flow-dataservice.test.ts` loads the tracked current-format `message-log-flow-long-label` directory through production `loadFlowData` and observes both `Project Manager:syspilot` and `TestTarget` plus two directional edges. The 2026-12-09 focused reader/Flow/spec run passes 45/45 and strict Sphinx passes.

**F3 converter confirmation:** PowerShell 7.7 parses ISO timestamps as `DateTime`, so the prior `.Replace()` expression fails before writing. The index-based command materialized all 6 sample entries as ordered `0000.json`–`0005.json` files and preserved `{destination,sender,text,timestamp}` in each.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/flow.md` | Documented dynamic chord ring scaling, narrow-pane `…` label shortening, and full-name hover tooltips under `Read the diagram` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/flow/README.md` | Synced `Features` bullet with `docs/user guides/flow.md` for dynamic label scaling, narrow-pane `…` shortening, and full-name hover tooltips | Updated in this commit; triggers clean-tree VSIX build in Quality review |
| `README.md`, other `docs/user guides/*.md`, and other `packages/*/README.md` | Checked for Flow chord diagram references; existing descriptions remain accurate | Review sweep |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `fb1d9b60`. F1 and F2 remain verified, and F3 is closed: the tracked long-label fixture works and the documented converter yields both legacy archives in the correct order in PowerShell 7.7. No shared EDH run was performed by Quality; the User accepted the changed behavior in an isolated EDH, as recorded below.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE horizontal coverage | `same-document` for all four changed Needs | `analyze_mece.py <ID> --scope same-document`; zero structural findings. Story peer: `US_FLOW_LOGVIEWER`; requirement peers: `REQ_FLOW_ACTORCLICK`, `REQ_FLOW_DATASOURCE`, `REQ_FLOW_LOADMORE`, `REQ_FLOW_LOGVIEWER`, `REQ_FLOW_PACKAGE`, `REQ_FLOW_REQUEUE`, `REQ_FLOW_TIMELENS`, `REQ_FLOW_WEBVIEWPANEL`; design peers: `SPEC_FLOW_ACTORCLICK`, `SPEC_FLOW_DATASERVICE`, `SPEC_FLOW_LOADMORE`, `SPEC_FLOW_LOGVIEWER`, `SPEC_FLOW_REQUEUE`, `SPEC_FLOW_TIMELENS`, `SPEC_FLOW_WEBVIEW`; journey peer: `AC_FLOW_LENS_JOURNEY`. Checked unique criterion IDs in the story, requirement and design. | The new outcome concerns labels only, not placement, data selection, lens behavior or log browsing. The new step inherits legacy setup (F3). | Structured coverage data unavailable; structural checks do not prove rendering or journey behavior. |
| Trace relationship review | Both directions, depth 1, for `US_FLOW_CHORDVIEW`, `REQ_FLOW_CHORDVIEW`, `SPEC_FLOW_CHORDRENDER` and the changed Flow view journey | `analyze_trace.py <ID> --direction both --depth 1`; 14/14, 5/5, 6/6 and 1/1 edges resolve. Reviewed the resolved union: the four seeds, `AC_FLOW_LENS_JOURNEY`, `MOD_FLOW`, `REQ_FLOW_ACTORCLICK`, `REQ_FLOW_DATASOURCE`, `REQ_FLOW_LOADMORE`, `REQ_FLOW_PACKAGE`, `REQ_FLOW_TIMELENS`, `REQ_FLOW_WEBVIEWPANEL`, `SPEC_FLOW_ACTORCLICK`, `SPEC_FLOW_TIMELENS`, `SPEC_FLOW_WEBVIEW`, `US_COM_SEND`, `US_EXP_SIDEBAR`, `US_FLOW_LOGVIEWER` and `US_MSG_EDITORPLACEMENT`. | The user outcome traces to sizing and hover behavior (F1–F2). The journey-to-data-source boundary disagrees on fixture storage (F3). Other legacy data-service and log-viewer examples are outside this change. | A resolved edge does not show that runtime uses the prescribed fixture or font. |
| Semantic implementation and test review | Product and verification delta from `2d5cd077` to `f8cd7c8b` | Compared the renderer and pure layout with the label/tooltip criteria, tests, docs and fixture reader. Checked browser SVG bounds with the actual D3 bundle and independently probed truncation and fixture ingestion. | F1–F3. Fake-DOM and character-count tests miss the renderer font mismatch and the character split. | Chromium test uses an isolated page with webview theme CSS and a host message stub, not the shared EDH. |
| MECE, Trace and delta review | Same four seeds, peer scope and depth as above; `5f21e514..2759068d` | Both analyzers rerun on the strict build: peer sets and edge counts unchanged, zero structural findings, all edges resolve. Reviewed changed requirement and design against the same peers, actual SVG metrics, both segmentation branches and affected tests. | F1 verified. The new design's assured grapheme behavior and its prescribed code-point fallback disagree (F2). Acceptance procedure and reader unchanged (F3). | Structured coverage data unavailable; browser coverage is limited to the reproduced cases and does not exercise the extension host. |
| MECE, Trace and F2 delta review | Same four seeds, peer scope and depth as above; `12985be5..9883cca5` | Strict rebuild and both analyzers confirm unchanged peers and resolved neighborhoods, with zero structural findings. Read the narrowed design against the unchanged requirement, peers and runtime delta. | F2 closed: the design no longer mandates a branch that contradicts the grapheme guarantee. F3 is unchanged. | The graph checks do not prove grapheme behavior; the helper and runtime probes below supply that evidence. |
| MECE, Trace and F3 delta review | Same four seeds, peer scope and depth as above; `33e2c733..74f01879` | Strict build and both analyzers confirm unchanged peer sets and 14/14, 5/5, 6/6 and 1/1 resolved edges, no structural findings. Compared the changed shared setup and both journeys with the production archive reader and runtime. | The direct-copy fixture works; the legacy converter fails before writing any sample record, affecting the pre-existing view and lens steps. | Neither the analyzers nor the new reader test execute the documented converter or exercise a live host. |
| MECE, Trace and converter delta review | Same-document peers and both directions at depth 1 for the same four seeds plus `AC_FLOW_LENS_JOURNEY`; `053fa6fd..fb1d9b60` | No structural findings; the lens journey has peer `AC_FLOW_VIEW_JOURNEY` and its one edge to `US_FLOW_CHORDVIEW` resolves. Read both journey setups against the filename-sorted archive reader and the default cap. | F3 closed: indexed filenames preserve order for both dated fixtures. The default lens still receives the newest 30 records; the revised setup creates archive files without changing runtime storage or label behavior. | Lens interaction, panel lifecycle and User Validation were not executed. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `flow-chord-dynamic-radius`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `flow-chord-dynamic-radius`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Flow and spec suites; webview type-check | `npm test -- src/tests/flow-activation-guard.test.ts src/tests/flow-archive-requeue.test.ts src/tests/flow-chord-layout.test.ts src/tests/flow-webview-chord.test.ts src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts --testTimeout 15000`; `tsc -p packages/flow/webview` at `f8cd7c8b` | Pass: 7 files, 53 tests; type-check passed. |
| Strict Sphinx and compilation | `python -m sphinx -q -b html docs docs/_build/html -W --keep-going -E`, `npm run compile`, `node packages/core/build.js --minify`, and `git diff --check` at `f8cd7c8b` | Pass. Manifests and lockfile unchanged from the previously installed review revision. |
| Six VSIX archives | Clean `f8cd7c8b`; `vsce package --no-dependencies` for Core, PIM, Recorder, MCP, Flow and Kanban | Pass: expected metadata, README and entry point in all six. Flow includes the revised README and the built chord bundle byte for byte, without raw layout source. |
| Browser SVG bounds | `f8cd7c8b` actual browser bundle, headless Chromium, two balanced actor groups | Fail (F1): at 540 px, the label of 48 `i` characters plus `:syspilot` reaches x=542 with Segoe UI. At 600 px, the qualified sample reaches x=617 with an inherited monospace font, but stays within x=591 with Segoe UI. |
| Character boundary and fixture probes | `f8cd7c8b` real layout helper and real archive reader, isolated fixtures | Fail (F2–F3): alongside a one-pixel-per-code-unit measurer, a 158 px pane can produce an unpaired surrogate before the ellipsis. The edited six-message fixture yields zero entries when copied to `log.json` beside an absent archive, versus six entries and the intended qualified node as individual archive records. |
| Corrected Flow/spec suites, type-check and strict docs | Same seven Vitest files, direct webview `tsc`, and strict Sphinx at `2759068d` | Pass: 56/56 tests, type-check and strict docs. The new combining-sequence test exercises only the primary segmentation path. |
| Corrected compilation and six VSIX archives | Same compile, Core minified bundle and six-package recipe from clean `2759068d`; manifests unchanged | Pass: all six metadata, README and entry point checks; the Flow archive contains the current chord bundle byte for byte. |
| Corrected browser SVG bounds | Same original horizontal clipping cases using the actual bundle at `2759068d`; narrow and widen with resize events | Pass (F1): right edge x=532/540 px with Segoe UI and x=592/600 px with monospace. At 220/240 px respectively labels show an ellipsis, stay within bounds, and preserve full hover text; widening restores the full labels. |
| Corrected character boundaries | `2759068d` real layout helper, width 158, angle pi/2, one-pixel-per-code-unit measurer; run with and without `Intl.Segmenter` | Normal path passes both names, and both paths preserve the supplementary-character boundary and the full name. Fail (F2): without `Intl.Segmenter`, `Ae` + U+0301 + `B` renders as `Ae…` instead of keeping or dropping the accented character as a unit. |
| F2 grapheme cutoffs and runtime | Bundled real helper at `9883cca5`, angle pi/2 and one pixel per code unit; installed VS Code 1.149.1 runtime (Chromium 150, Node 24) | Pass: at 158 px each supplementary, combining and joined-emoji case yields `A…`. At 160, 160 and 166 px respectively the whole next grapheme fits before the ellipsis. Full identity survives all six cases. The VS Code runtime has `Intl.Segmenter`; the manifest floor (`^1.144.0`) postdates the API's Chromium introduction. |
| F2 regression, strict docs and six VSIX archives | Same seven Vitest files, direct webview `tsc`, strict Sphinx, compile, minified Core bundle and six-package recipe from clean `9883cca5`; reused installed dependencies because manifests and lockfile are unchanged | Pass: 56/56 tests, type-check, strict docs and all six package identity, README and entry point checks. The packed Flow chord script is byte-identical to the build and excludes raw layout source. |
| F3 regression and strict docs | Same seven Vitest files plus `src/tests/message-flow-dataservice.test.ts`, `--testTimeout 15000`; strict Sphinx at `74f01879` | Pass: 64/64, strict docs. Package and runtime files are unchanged from `9883cca5`. |
| F3 long-label fixture and resize | `74f01879`: copied the two tracked files into a scratch workspace's archive, used production `loadFlowData`, then sent the result to the actual D3 bundle in isolated Chromium | Pass: two opposing edges; at 600/220/600 px the visible label was full/`Proje…`/full, with right edges at 592/211/592 px. The narrow ring radius was 60 px and hover and click kept `Project Manager:syspilot`. This exercises step 5 behavior with a host stub, not the full live journey. |
| F3 shared fixture conversion | `74f01879`: ran the documented `ConvertFrom-Json` and filename expression on `message-log-flow-sample.json` in PowerShell 7.7, without writing to any archive | Fail: the first timestamp is `System.DateTime`; `.Replace(':', '-')` fails before the first archive record is written. Both legacy fixture procedures use the same expression. |
| Verified F3 converter | `fb1d9b60`: executed the committed PowerShell block in scratch, first for the sample and then for the cap fixture, checking records with production `loadFlowData` | Pass: 6 and 520 BOM-free JSON records accepted, in fixture order, with unchanged message fields and timestamp instants. Sample edges contain three messages each. The cap's oldest 20 messages are excluded from the default newest-30 read. |
| F3 final reader/spec regression | `fb1d9b60`: `message-flow-dataservice` and the three specification test files, `--testTimeout 15000`; strict Sphinx | Pass: 36/36 and strict docs. Package files, tests and fixtures are unchanged since `74f01879`; Chromium and VSIX evidence remains applicable. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/flow-chord-dynamic-radius`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | - | - |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User, and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_FLOW_CHORDVIEW` AC-9: tried the changed label behavior (view journey step 5) in the isolated K94 Flow Extension Development Host with the two-message fixture, built from `e77fdf49` | User replied directly: “perfekt funktioniert”. This accepts the changed behavior; the full journey was not reported. | 2026-12-09 22:38 CET |

**Decision:** accepted

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `flow-chord-dynamic-radius`, and integrates `feature/flow-chord-dynamic-radius`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/flow-chord-dynamic-radius` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/flow-chord-dynamic-radius`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/flow-chord-dynamic-radius` into `development`.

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

**Final outcome:** Flow chord ring radius now follows measured label widths with a 60 px floor, grapheme-safe ellipsis truncation, full name in tooltip and resize re-render. Accepted by the User after trying it in an isolated EDH (no full journey claim). Squash-integrated into `development` as `14fa05eb`; statistics in `.syspilot/stats/flow-chord-dynamic-radius-stat.md` (window overlaps other crews' sessions). Unattended layout constants (`MIN_RADIUS = 60` etc.) were accepted with the validation.
