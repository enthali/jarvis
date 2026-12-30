# Update Contract: syspilot-tool-dev-v0.14.1

**Status:** active<br>
**Definitions:** `docs/Jarvis Contracts/update.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Admin@Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/syspilot-tool-dev-v0.14.1<br>
**Operation Mode:** user-guided<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T15:17Z | Project Manager | Admin@Crew1 | User released Intent & Release (approved via ask_user, Operation Mode user-guided). Run Delta and Pin Check for v0.14.0 -> v0.14.1 (`1b97690e75c5c918daab9fcc7201f9cea909bb4a`). |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | held |
| development | Project Manager | not held |

## Intent

**Intent:** Update the installed Syspilot Flight Profile `tool-dev` in Jarvis from `v0.14.0` (`ca1955cddc8a64e65041ffb375b0929e373f3b2f`) to tagged release `v0.14.1` (`1b97690e75c5c918daab9fcc7201f9cea909bb4a`, tag object `c75161f5a6ae4d6729cde3d3abcbee1e0722df67`) in `https://github.com/enthali/syspilot`.<br>
**Oracle:** Reviewed per-artifact delta is approved by User before target edits; approved changes are applied with documented deviations; agreed checks pass; `.syspilot/project.toml` records `v0.14.1` / `1b97690e75c5c918daab9fcc7201f9cea909bb4a` as verified; integrated onto `development`.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Profile, target, branch and outcome are recorded; User releases the Contract. | User | checked @ a94c0c02 |
| **Delta and Pin Check** | Admin | Baseline evidence is assessed and the exact target is verified; the complete per-artifact delta, dependent checks and proposed deviations are recorded and approved before target edits. Unknown baseline evidence has a User decision. | User | open |
| **Apply Update** | Developer | Approved decisions are applied against the target, deviations have reasons, dependent checks are migrated, and historical records remain unchanged. | Quality | open |
| **Revalidation** | Tester | Agreed checks pass; failures and exact-base comparisons are recorded and unresolved failures block. | Quality | open |
| **Verified Baseline** | Admin | After Apply Update and Revalidation are checked and agreed checks succeed, the installed baseline records the exact verified target pin and approved selections. | Quality | open |
| **Integration & Closure** | Project Manager | All other Goals are checked; integration, remote disposition and resource release are recorded. | — | open |

## Records

### Governing References

For an approved read-only pair:

| Target repository | Tag | Resolved commit | update.md source path | contract-documents.md source path | User approval |
|---|---|---|---|---|---|

### Baseline and Target

**Installed profile and selections:** `tool-dev`; `installed_contracts = ["contract-documents.md", "change.md", "update.md", "release.md", "process-change.md", "model-considerations.md"]`<br>
**Baseline source:** `https://github.com/enthali/syspilot`, tag `v0.14.0`, commit `ca1955cddc8a64e65041ffb375b0929e373f3b2f` (`baseline_status = "verified"` in `.syspilot/project.toml`)<br>
**Update branch base:** `b7b273597b92a3859582538cea3a290e4d485cab`<br>
**Target source:** `https://github.com/enthali/syspilot`, tag `v0.14.1` (tag object `c75161f5a6ae4d6729cde3d3abcbee1e0722df67`), commit `1b97690e75c5c918daab9fcc7201f9cea909bb4a`

### Delta and Decisions

| Artifact / destination | Installed upstream state | Current state | Target upstream state | Impact / dependent checks | Recommendation | User decision / deviation reason |
|---|---|---|---|---|---|---|

### Verification

| Check / command | Target result and evidence | Commit |
|---|---|---|

### Failure Disposition

| Failure / check | Exact branch base and comparable conditions | Base result / evidence | Classification | Project Manager disposition |
|---|---|---|---|---|

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|

### Closure

| Verified baseline commit | Integration / remote disposition | Resource release | Evidence |
|---|---|---|---|
