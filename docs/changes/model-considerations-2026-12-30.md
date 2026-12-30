# Model Considerations Contract: 2026-12-30

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/model-considerations.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T15:13Z | Project Manager | Admin | User released the Contract (approved via ask_user). Run Decision and Agent files; use `jarvis.model-costs`; local models excluded. |
| 2026-12-30T15:20Z | Admin | User | Recorded Decision (`Gemini Helium` for 7 roles, `GPT-6.2 Sol` for Quality, `Claude Haiku 5.5` for Subagents) and updated `.agent.md` files across `@`, `@Lab`, `@Crew1`, `@Crew2`, and `@Crew3` (`cf6ad95c`). Ready for User check of Decision and Agent files. |
| 2026-12-30T15:16Z | User | Project Manager | User approved Decision and Agent files (`ask_user`: approve_and_close); Contract closed. |

## Intent

**Intent:** Keep every actor on the most cost-effective current GitHub Copilot option that meets its Min Index. Refresh regularly, especially when the offering changes. User scope 2026-12-30: GitHub Copilot offering only; local models (Strix Halo) stay out.<br>
**Oracle:** Every actor's Decision model meets Min Index and cost rules (Quality uses a different family) and every `<actor>.agent.md` matches Applied and Decision.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Decision:** every actor has the eligible lowest-cost Recommendation with index and prices. | Admin | Each model meets Min Index and cost rules; Quality uses a different family. | User | checked @ cf6ad95c |
| **Agent files:** every `<actor>.agent.md` holds its Decision model and Applied records each edit; Subagents are set via `/subagents`. | Admin | Each `model:` line matches Applied and Decision. | User | checked @ cf6ad95c |

## Records

### Decision

| Actor | Model | Index | Input | Output | Cache read | Cache write | Notes |
|---|---|---:|---:|---:|---:|---:|---|
| Research | Gemini Helium | 55 | 150 | 750 | 7.5 | 0 | Min 55; 79.4 cr/Contract (11 Contracts); lowest-cost eligible |
| Architect | Gemini Helium | 55 | 150 | 750 | 7.5 | 0 | Min 55; 217.7 cr/Contract (47 Contracts); lowest-cost eligible |
| Admin | Gemini Helium | 55 | 150 | 750 | 7.5 | 0 | Min 50; 122.0 cr/Contract (61 Contracts); ties Hydrogen on cost, higher index (55 vs 51) |
| Project Manager | Gemini Helium | 55 | 150 | 750 | 7.5 | 0 | Min 55; 251.9 cr/Contract (63 Contracts); lowest-cost eligible |
| Quality | GPT-6.2 Sol | 54 | 200 | 1000 | 10 | 250 | Min 50; 318.4 cr/Contract (63 Contracts); OpenAI (differs from Google); User-selected over tied Claude Sonnet 5.6 (59) |
| Technical Writer | Gemini Helium | 55 | 150 | 750 | 7.5 | 0 | Min 50; 128.5 cr/Contract (59 Contracts); ties Hydrogen on cost, higher index (55 vs 51) |
| Developer | Gemini Helium | 55 | 150 | 750 | 7.5 | 0 | Min 50; 457.2 cr/Contract (50 Contracts); GPT-6.1 Terra (47) below Min 50; MAI Code 2 unbenchmarked |
| Tester | Gemini Helium | 55 | 150 | 750 | 7.5 | 0 | Min 50; 227.3 cr/Contract (46 Contracts); GPT-6.1 Terra (47) below Min 50; MAI Code 2 unbenchmarked |
| Subagents | Claude Haiku 5.5 | 34 | 10 | 50 | 1 | 12.5 | Min 30; GPT-6 Luna (24) below Min 30; MAI Code 2 Flash unbenchmarked; set via `/subagents` |

### Applied

| Agent file | Before | After |
|---|---|---|
| `.github/agents/Admin.agent.md` | `Gemini 4 Hydrogen (copilot)` | `Gemini Helium (copilot)` |
| `.github/agents/Project Manager.agent.md` | `Claude Sonnet 5.5 (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Lab/.github/agents/Research@Lab.agent.md` | `Gemini 4 Neon (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew1/.github/agents/Admin@Crew1.agent.md` | `Gemini 4 Hydrogen (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew1/.github/agents/Architect@Crew1.agent.md` | `Gemini 4 Neon (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew1/.github/agents/Developer@Crew1.agent.md` | `GPT-6.1 Terra (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew1/.github/agents/Quality@Crew1.agent.md` | `GPT-6.2 Sol (copilot)` | `GPT-6.2 Sol (copilot)` |
| `../jarvis.worktrees/Crew1/.github/agents/Technical Writer@Crew1.agent.md` | `Gemini 4 Hydrogen (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew1/.github/agents/Tester@Crew1.agent.md` | `GPT-6.1 Terra (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew2/.github/agents/Admin@Crew2.agent.md` | `Gemini 4 Hydrogen (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew2/.github/agents/Architect@Crew2.agent.md` | `Gemini 4 Neon (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew2/.github/agents/Developer@Crew2.agent.md` | `GPT-6.1 Terra (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew2/.github/agents/Quality@Crew2.agent.md` | `GPT-6.2 Sol (copilot)` | `GPT-6.2 Sol (copilot)` |
| `../jarvis.worktrees/Crew2/.github/agents/Technical Writer@Crew2.agent.md` | `Gemini 4 Hydrogen (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew2/.github/agents/Tester@Crew2.agent.md` | `GPT-6.1 Terra (copilot)` | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew3/.github/agents/Architect@Crew3.agent.md` | *(absent)* | `Gemini Helium (copilot)` |
| `../jarvis.worktrees/Crew3/.github/agents/Quality@Crew3.agent.md` | *(absent)* | `GPT-6.2 Sol (copilot)` |
