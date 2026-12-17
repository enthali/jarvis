---
description: "Governs Contract responsibility, committed handoffs, consultation, and blocker escalation for every Jarvis actor."
applyTo: "**"
---
# Contract Handling

`Current responsibility` is temporary authority to maintain the Contract. Durable authority stays with each Goal's `Owner` and `Checked by`.

## Goal State

- Status: `open`; Owner sets `done @ <sha>`; Checked by sets `checked @ <sha>`; Checked by or a blocked downstream Actor may set `reopened` with a reason in `## Records`; use reasoned `n/a`.
- Legacy Contracts without a `## Goals` table (`release.md` until its migration, closed Contracts) keep their artifact-table statuses.

## Contract-Scoped Memory

Knowledge that applies only to one Contract kind lives in a companion memory node `memory/contract-<kind>.md` inside the actor's directory, where `<kind>` is `change`, `process-change`, `release`, or `model-considerations`. An actor that holds knowledge specific to a kind links `memory/contract-<kind>.md` once from its `context.md` (no link or file is required for kinds where the actor holds none).

## Handoff

- **HANDOFF** (via `SEND`) — after completing work, select the next logical included Goal owner whose work can progress the Contract. Commit Goal status, evidence, records, owned work, and `Current responsibility` as one consistent state before sending HANDOFF. This intentionally prioritizes single-writer, consistent Contract state over uninterrupted communication and accepts the brief notification gap. In the HANDOFF message, name the Contract path and the commit; the completed outcome is the last Handover-log line and the remaining work is the open Goals. Keep notes and messages short and direct: facts and decisions, no recited evidence, no instruction to a receiver who owns the next Goal. Consider updating your `context.md` (or the active Contract kind's `memory/contract-<kind>.md`) according to the memory instructions.
- **ACK** (via `RESPOND`) — before starting work received through a HANDOFF, re-read your own `context.md`, any `memory/contract-<kind>.md` matching the active Contract's kind (`change`, `process-change`, `release`, or `model-considerations`) when present in your memory graph, your role card, the active Contract, and its named `Definitions` (`Process` for a legacy Contract), then verify that the named commit's Contract header states `Current responsibility` as yourself. When it does, RESPOND with ACK. When it names another actor, escalate the discrepancy in place of an ACK.

## Consultation

- **CONSULT** (via `SEND`) — request advice or review from another actor at any time, explicitly marked as a consultation. `Current responsibility` stays with its holder; the consulted actor reads the Contract and the versioned work artifacts and answers with findings, writing no Contract or versioned artifact.
- **CONSULTRESPOND** (via `RESPOND`) — return the consulted actor's answer or findings to the asker. `Current responsibility` stays with its holder.

Questions and escalation leave `Current responsibility` with its holder. When no included artifact owner can progress the Contract, record an actionable blocker and escalate.
