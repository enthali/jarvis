# Contract Documents

A Contract is durable shared state for a goal-driven agreement. It defines
what must become true, not how Actors work.

`model-considerations.md` is the compactness and tone reference. Individual
Contract kinds reference this document in their opening line.

## Definitions

- **Goal:** a row in `## Goals` with
  `Goal | Owner | Oracle | Checked by | Status`.
- **Goal:** names the required truth or artifact; **Oracle:** the inspectable
  condition proving it; **Owner:** the actor delivering it; **Checked by:** the
  actor checking the Oracle.
- **Status:** `open`; `done @ <sha>` by Owner; `checked @ <sha>` by Checked by;
  `reopened` by Checked by or a blocked downstream Actor with a reason in
  `## Records`; or reasoned `n/a` in the row.
- **Records:** replace-in-place durable facts and evidence needed for Oracles.
  Git preserves history. Only `## Handover log` is append-only.
- **Handover log:** `Date-Time | From Actor | To Actor | Note`; the
  handing-over actor appends one line as the last act before handing over, in
  the same commit that changes `Current responsibility`, taking
  `Date-Time` as `YYYY-MM-DD HH:MM` local time from the system clock. The note
  states what the owner did and the facts that change the next owner's
  situation; evidence stays in Records and remaining work in the open Goals.
  The committed `Current responsibility` header remains authoritative.
- **Administrative closure:** a terminal PM-owned `Closure` Goal may use
  `Checked by: —` and completes with `done @ <sha>` only after all prior
  active Goals are `checked @ <sha>`.
- **Two-part Contract:** Part 1 defines domain terms and a Part 2 template.
  Part 2 uses `**Definitions:**`, `**Contract owner:**`, `## Handover log`,
  `## Intent`, `## Goals`, and `## Records`.
- **Refresh on acknowledgement:** the receiving actor re-reads its own
  `context.md`, any matching `memory/contract-<kind>.md`, its role card, the
  Contract, and the named Definitions, and verifies the committed
  `Current responsibility` before it acknowledges
  (`.github/instructions/contract-handling.instructions.md`).

## Intent

State the shared outcome once, immediately before `## Goals`. Intent explains
what the actors aim to achieve together; it is neither a Goal nor evidence.

## Goals

Every Contract has one `## Goals` table as the sole ownership statement. Only
Owner sets `done`; only Checked by sets `checked`; Checked by or a blocked
downstream Actor may set `reopened`. Scope widening reopens affected Goals.
Requesting a User check presents the Contract in that step: a direct link to
the concrete Contract or its Goal section, opening or focusing it in the User's
editor only on User request, so asynchronous presentation neither redirects
active User typing nor leaves a stale editor buffer open. A Contract closes
when every non-`n/a` Goal with an assigned checker is `checked @ <sha>` and
each administrative closure Goal (`Checked by: —`) is `done @ <sha>` with
traceable closure evidence in Records.

## Records

Records contain only current durable state: intent, blockers, findings,
decisions, verification, and otherwise untracked Oracle evidence. Replace stale
facts; do not duplicate workflow prose.

Quality-checked Contracts use one `### Findings & Final Approval` table with
`Round | Severity | Goal | Owner | Finding or approval | Commit`. Severity is
`blocker | major | minor`, or `—` for `No findings` / final approval. Quality
stops after five unresolved review rounds and escalates to Project Manager and
User. Release Contract product defects abort and escalate immediately.

## Definitions Boundary

Multiple Goals share one responsibility, release, validation, and integration
boundary. Operation and collaboration modes belong to the individual Contract,
not this method. Single-run Setup Contracts stay one document. Phase 2 legacy
Contracts may temporarily retain `Process:` until migrated.

`release.md` keeps its previous artifact-table format until its migration
Change updates the template together with the tests that pin its text;
until then it follows the previous method (single ownership statement,
replace-in-place state, append-only Handover log, scope-change rule) stated
in its own template.
