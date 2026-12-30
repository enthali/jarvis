# Model Considerations Contract: 2026-12-30

**Status:** active<br>
**Definitions:** `docs/Jarvis Contracts/model-considerations.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Admin<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T15:13Z | Project Manager | Admin | User released the Contract (approved via ask_user). Run Decision and Agent files; use `jarvis.model-costs`; local models excluded. |

## Intent

**Intent:** Keep every actor on the most cost-effective current GitHub Copilot option that meets its Min Index. Refresh regularly, especially when the offering changes. User scope 2026-12-30: GitHub Copilot offering only; local models (Strix Halo) stay out.<br>
**Oracle:** Every actor's Decision model meets Min Index and cost rules (Quality uses a different family) and every `<actor>.agent.md` matches Applied and Decision.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Decision:** every actor has the eligible lowest-cost Recommendation with index and prices. | Admin | Each model meets Min Index and cost rules; Quality uses a different family. | User | open |
| **Agent files:** every `<actor>.agent.md` holds its Decision model and Applied records each edit; Subagents are set via `/subagents`. | Admin | Each `model:` line matches Applied and Decision. | User | open |

## Records

### Decision

| Actor | Model | Index | Input | Output | Cache read | Cache write | Notes |
|---|---|---:|---:|---:|---:|---:|---|

### Applied

| Agent file | Before | After |
|---|---|---|
