# Process Change Contract: crew3-release-and-change-clarifications

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/process-change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Admin<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-23T14:18Z | Project Manager | Admin@Crew3 | User approved `Intent & Release` (`checked @ 434f74c6`) at `2026-12-23T14:18Z`, `Operation Mode: autonomous`. Next: `Changed process documents` (update all 3 documents, run required consultations with affected owners, hand to `Quality@Crew3`). |
| 2026-12-23T14:25Z | Admin@Crew3 | Quality@Crew3 | `Changed process documents` done @ 68776fe4: 3 documents updated, Project Manager consultation `proceed` (note applied), strict docs build passed. Next: Quality review of the 3 documents against same-kind peers. |
| 2026-12-23T14:35Z | Quality@Crew3 | Project Manager | Review proceed, Changed process documents checked @ 3e35bead. Next: User Validation. |
| 2026-12-23T14:25Z | Project Manager | — | User accepted `User Validation` (`checked @ d52c1314`) at `2026-12-23T14:25Z`. Squash-integrated onto `development` (`5cbe01ad`, branch retained), pushed, detached `Crew3`, and released `Crew3`. |

## Intent

**User story:** As the Jarvis team operating three execution crews and the K48 `change.md` prototype, we need `release.md`, `Jarvis Actors/index.md`, and `change.md` to reflect same-tag release reruns, the third crew (`@Crew3`), and the three Retro #6 prototype clarifications so Actors follow accurate, unambiguous process rules.<br>
**Scope:** `docs/Jarvis Contracts/release.md` (one-line same-tag rerun instruction after a partial Marketplace publish failure), `docs/Jarvis Actors/index.md` (include `@Crew3` and current instance count), and `docs/Jarvis Contracts/change.md` (clarify `resolved @ <sha>` commit reference, empty `### Design Review` convention `"none"` vs. `n/a (reason)`, and `Design Review` ordering relative to `Infrastructure Impact`).<br>
**Observable outcome:** All three process documents carry the updated rules consistently with no contradiction against same-kind peers; required owner consultations and `Quality@Crew3` review record `proceed`; User accepts the observable outcome before integration onto `development`.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Intent, integration target, mode, and affected paths are recorded and released by User. | User | checked @ 434f74c6 |
| **Changed process documents** | Admin@Crew3 | Every included path, rationale, check, and required consultation disposition is recorded. | Quality@Crew3 | checked @ 3e35bead |
| **User Validation** | Project Manager | Quality's direct proceed and evidence are presented; User accepts the observable outcome. | User | checked @ d52c1314 |
| **Integration & Closure** | Project Manager | Integration target and actual commit are recorded; all other active Goals are checked. | — | done @ 5cbe01ad |

## Records

### Integration

**Target:** `enthali/jarvis` `development` (pushed to `origin/development`)<br>
**Working branch:** `process/crew3-release-and-change-clarifications` (in `Crew3` worktree, holding `Crew3`)<br>
**Integration commit:** `5cbe01ad`

### Changed Process Documents

| Document | Change and rationale | Consultation | Check / evidence |
|---|---|---|---|
| `docs/Jarvis Contracts/release.md` | One-line same-tag rerun after partial Marketplace publish failure: re-run the failed `release.yml` job; never move/delete/re-push the tag. | Project Manager (release process owner): proceed. | `68776fe4`; strict docs build passed. |
| `docs/Jarvis Actors/index.md` | Roster adds `@Crew3`; 21 instances (3 root + 3×6 crew). | Project Manager: proceed. | `68776fe4`; strict docs build passed. |
| `docs/Jarvis Contracts/change.md` | `resolved @ <sha>` = resolving commit on working branch; empty `Design Review` = one "none" row, `n/a (reason)` only skips the Goal; Design Review precedes Implementation, independent of Infrastructure Impact, sequential under single-writer responsibility (PM note applied). | Project Manager (Change process owner): proceed with one non-blocking note, applied. | `68776fe4`; strict docs build passed. |

### Quality Review

| Affected document / kind | Same-kind peer set | Evidence | Finding | Limits |
|---|---|---|---|---|
| `release.md`, `Jarvis Actors/index.md`, `change.md` | `process-change.md`, `contract-documents.md`, `Jarvis Actors/*.md` cards, prior Change Contracts (`kanban-filter-detail-sort`, `actor-files-month-year-grouping`, `release-yml-idempotent-marketplace-publish`) | Diff `a9406a8c..3e35bead`; grep of `docs/` for stale roster counts, `re-push`, `Design Review` wording; Admin's strict docs build. | proceed: no contradiction; 21 = 3 root + 3x6 crew is correct; rerun line fits the adjacent re-run rule; Design Review "none" row and ordering match peers' usage. | Content outside `docs/` unexamined; build not re-run. |

### Supporting Checks

| Scope | Command / result |
|---|---|
| All three documents | `python -m sphinx -b html docs <tmp> -W --keep-going`: exit 0. |
