# Memory Tool Contract

**Version:** v0.18 (v0.17 at `6bc1b36e` with the PM's three wording fixes, which that commit already contains, now under the v0.18 label; v0.17 at `a0eb5215` with the equal-size reading attributed to the Project Manager and the over-budget next-write rule corrected; v0.15 at `c5faecaf` plus the marker-overhead edge case and the reviewed-`drop` rule; User decision of 2027-01-02, option B, applied: one budget of 4,000 code points over the whole file, seed and references included; a write is accepted iff the resulting size is within the budget or not larger than the current size (the equal-size reading is the Project Manager's, not the User's; the User's text covers reductions and increases only); the two-cap design and the separate file limit are withdrawn; supersedes v0.14 at `2835d0d7`; not agreed). Earlier basis: (v0.14 was the two-cap design; v0.13 supersedes v0.12 at `f5e69e5c` before its check: the single whole-file cap is replaced by two structural caps, managed 4,000 and unmanaged 2,000, whose sum is the file limit; migrate ordering fixed; managed-looking lines before the marker refused; residual limits named; 16-hex ids; OQ-2, OQ-3, OQ-6, OQ-10 closed; not agreed). Earlier basis: (`migrate` with optional `newEntry` and `restSeed`; `add` keeps `MIGRATION_REQUIRED`; Project Manager's second decision, 2027-01-02; not agreed). Project Manager's KISS decision: no positional or link-based seed classifier in Jarvis; the Actor gives every non-blank line one disposition. v0.4 (`a5fff822`) is superseded before agreement by the Syspilot review of v0.3 at `a5245407` and the follow-up on nonconforming files, seed kinds, and recovery (Project Manager's instruction, 2027-01-02). `migrate` is a separate operation (Project Manager's decision, ADR in the Jarvis Contract, under the User's conditional decision 8; the User may reverse).<br>
**Owner of the mechanism:** Jarvis (Architect@Crew1)<br>
**Owner of the policy:** Syspilot (format, types, source and owner rules, lint)<br>
**Repository path:** `docs/changes/actor-memory-architecture-phase0.evidence/memory-tool-contract.md`<br>
**Stable reference:** the SHA-256 of this file's content, recorded at agreement together with the agreed commit. The content hash, not the branch commit, is the stable reference: a squash merge changes commit ids, so the commit is an immutable record of one state only, and the hash stays valid after integration if the file content is unchanged.<br>
**Carried through publication and integration:** this file lives under `docs/changes/` and is part of the squash integration of this Change; it must not be moved or renamed during publication.<br>
**Referenced by:** `docs/changes/actor-memory-architecture-phase0.md` (Jarvis) and the Syspilot Phase 0 Contract. Both cite this file by version, path, and content hash.

Decisions of the User that this version applies are in the Jarvis Contract under `### User Decisions`, decisions 1 to 12.

## 1. Scope

One native memory tool for one managed file per Actor, `context.md`. The MVP operations are `read`, `add`, `replace`, `remove`, `apply_delta`, and `migrate` (a separate operation). Legacy migration is the `migrate` operation. Advanced lifecycle, automatic flush, background reflection, extra memory files, and advanced provenance are out of scope (decision 10).

The tool is independent of Git. It performs no Git command and reads no Git state (decision 1).

## 2. Surface

- Tool name: `jarvis_memory`; chat reference `#jarvis_core_memory`.
- Registered as an AHP tool spec, next to `createActorMessageTools` (`packages/core/src/extension.ts:413`).
- The tool takes **no `actor` parameter**. The caller is the Actor of the calling chat, resolved by `ActorScanner.actorOfChat(ctx.title, ctx.workingFolder)` (`packages/core/src/engine/actors/actorScanner.ts:112-120`). A call from a chat that is not an Actor chat is refused.
- Every write takes `expectedRevision`.

## 3. Identity, path and limits of the caller check

- The Actor folder is resolved with `getActorsDir()`: root Actor `<actorsDir>/<name>`; worktree Actor `<name>@<worktree>`. The memory file is always `context.md` in that folder.
- The canonical target must stay inside the canonical Actor folder (`canonicalPath`). A dangling symbolic link is refused by `canonicalPath`. An existing link is followed, and its real path must stay inside the real Actor folder. Otherwise the call fails with `PATH_REFUSED`.
- `actorOfChat` returns an Actor only when exactly one Actor matches the chat title and working folder; otherwise the call is refused.
- **Residual limits, not proven:** the chat title and working folder are user-editable; a renamed chat is refused; a second chat with the same title and folder maps to the same Actor; the check proves the chat, not the agent that made the call. The User is the operator and the trust boundary. This is not a security proof.

## 4. Entry representation

A managed entry is one line:

```
- [m:<id> c:<category>] <text>
```

- `<id>`: 16 lowercase hex digits (64 random bits from the platform random source; User decision 4, OQ-3 closed), generated by Jarvis at `add` or at `migrate`, checked for uniqueness among **active** entries, and regenerated only on an active collision. The id carries no type.
- `c:<category>`: optional. An opaque label of at most 32 characters without whitespace or `]`. Jarvis stores and returns it and does not interpret it. Which values exist, and what they mean, is Syspilot's policy (open question OQ-1).
- `<text>`: the statement. No newline. Jarvis checks length and absence of newline, not content.
- Unchanged on `replace` and on a category change. A move between categories is a `replace` that changes `c:`; the id stays.
- A **managed line** is any line matching `^- \[m:[0-9a-f]{16}( c:[^\]\s]{1,32})?\] `. A line beginning `- [m:` that does not match is ambiguous: the file is `INVALID_MEMORY_FILE` wherever it is.
- **Marker.** The managed section starts at the single line `<!-- jarvis:memory -->` (exact text, owned by Jarvis). A file is `managed` if and only if the marker exists. Everything before the marker is unmanaged text (seed, Role Card and Skill references, static text); Jarvis writes the preserved seed bytes before the marker only by preserving them byte for byte. The one byte Jarvis may add before the marker is the separator blank line of `migrate` (§6a); it is new text, not preserved seed, and it is counted in the budget; a line there that matches the managed grammar is `INVALID_MEMORY_FILE` (`managed_line_before_marker`), so no entry can exist outside the managed section. Everything after the marker must be blank lines or managed lines; any other non-blank line after the marker is `INVALID_MEMORY_FILE` (`unexpected_line_after_marker`). More than one marker line is `INVALID_MEMORY_FILE` (`marker_count`). An empty managed section is the marker alone, with blank lines allowed.
- Unmanaged text before the marker is seed only through a `seed` disposition in a `migrate` call, named explicitly or implied by `restSeed` (§6a, §7); Jarvis does not classify its content. Seed lines are preserved byte for byte.
- No id is reused while its entry is active. The contract makes **no guarantee that a removed id is never reused** (decision 2).

## 5. Revision

`revision` is the full lowercase SHA-256 of the file's UTF-8 bytes as read. Every write must send `expectedRevision`. A mismatch returns `REVISION_CONFLICT` and writes nothing. A successful write returns the new revision. **No-op rule:** if the resulting bytes equal the current bytes, no write occurs and the current revision is returned. The revision is computed from the bytes as read; a file changed between `read` and the write is caught only by the check before the write, which is not atomic across processes (see §6a and the guarantee table).

## 6. Operations

| Operation | Parameters | Result |
|---|---|---|
| `read` | none | on a managed file: `revision`, `format` (`managed`), entries `{id, category, text, line}`; on a file without the marker: `revision`, `format` (`legacy`), `lines: [{line, text}]` for every non-blank legacy line (§7 step 1) |
| `add` | `text`, `category` (optional), `expectedRevision` | `{id, revision}`; on a file without the marker returns `MIGRATION_REQUIRED` (a first fact goes through `migrate`); on a managed file, including an empty section, appends the entry at the end of the managed section |
| `replace` | `id`, `text` and/or `category`, `expectedRevision` | `{revision}`; the id is unchanged |
| `remove` | `id`, `expectedRevision` | `{revision}` |
| `apply_delta` | `ops`, `expectedRevision` | `{revision}`, or an error with `index` |
| `migrate` | `lines` (each `{line, disposition}`; disposition `seed`, `convert` with optional `category`, or `drop`), optional `restSeed` (`true`: every non-blank line not named is `seed`), optional `newEntry` (`{text, category?}`), `expectedRevision` | `{revision, entries: [{id, line}], counts, seed_characters, restSeedLines}`; `line` is the resulting line number of each entry, converted or `newEntry`; `counts.seed` counts only explicitly named `seed` lines; `restSeedLines` counts lines seeded implicitly by `restSeed` (0 when not used); `newEntry` is optional, and a `migrate` with neither a `convert` line nor a `newEntry` is valid and leaves an empty managed section |

`apply_delta` ops are `add`, `replace`, and `remove`. All ops run on an in-memory copy. The final state is checked for budget and id integrity. One write, all or nothing. Line numbers in `ops` refer to the file state at `expectedRevision` (the pre-batch state); ops run in order on the in-memory copy; the `line` numbers of a `migrate` request refer to the file at `expectedRevision` (§6a). **Note on §8.1:** `apply_delta` is add, replace, and remove, as in §8.1. `migrate` is a separate operation: an extension of the §8.1 list, decided by the Project Manager under the User's decision 8 (KISS; see the ADR in the Jarvis Contract).

Example: request `{"operation":"add","category":"Decision","text":"Keep Jarvis policy-free.","expectedRevision":"<64 hex>"}`; result `{"id":"3fa91c0e2b7d4a10","revision":"<new 64 hex>"}`.

## 6a. Migrate operation (final form, v0.18)

Decided by the Project Manager under decision 8 (KISS): `migrate` is a separate operation with one precondition. Trade-offs: the Jarvis Contract, section `### Migrate Form`.

- Precondition: the file has no marker (`legacy`). A file with the marker returns `NOT_LEGACY` and nothing is written. Every non-blank line must be named in the request with exactly one disposition: `seed` (stays seed text; Jarvis does not judge its content), `convert` (receives a managed prefix with a new id; optional `category`), or `drop` (the Actor decided to remove it; never returned or logged; recovery is workspace-dependent and may be impossible, so the Actor reviews before calling; a mistaken `drop` is escalated to the User and no tool operation restores it). With `restSeed: true`, every non-blank line not named is `seed`; this is the Actor's affirmation, made after reading, that none of them is a learned entry. Jarvis cannot verify that the Actor read the lines before affirming `restSeed`, nor the classification itself; the result reports `counts.seed`, `restSeedLines` and `seed_characters` so the Actor can check what the affirmation covered. Per-line dispositions remain available and are the default. A missing or unknown disposition (without `restSeed`) refuses the whole request with `INVALID_ENTRY`; a non-blank line named twice refuses it with `index`; nothing is written in either case. Blank lines are unchanged.
- Ordering and placement: the unmanaged text (`seed` and blank lines, in their original order, byte-identical) stays at the top of the file; `convert` and `drop` lines are removed from it. The marker line is then appended; one blank line is added before it only when the preserved text is non-empty and does not already end with a blank line. The converted entries follow the marker in their original relative order, each with a new id and its text kept; a `newEntry` is appended last. A request with neither a `convert` line nor a `newEntry` yields an empty managed section (marker alone; no entry is fabricated). One atomic write.
- Budget rule: the resulting file must be within the §8 budget, or not larger than the current file. If neither holds, `migrate` is refused with `BUDGET_EXCEEDED` (`limit`: `file`, with `current`, `resulting` and `budget`) and nothing is written. Converting a line adds its prefix, so a `migrate` of an over-budget file is accepted only when it does not increase the size; the Actor must `drop` lines explicitly. Seed is never cut silently. Each non-blank line has exactly one disposition: a line named `drop` is removed; a line named `seed` is preserved byte for byte and is never removed by the tool. Marker-overhead edge case (scenario 30): if the preserved seed and references, with the marker line and the entry prefixes, leave no `migrate` whose result is not larger than the current file, `migrate` is refused with `BUDGET_EXCEEDED` (`limit`: `file`, with `current`, `resulting` and `budget`) and nothing is written. The documented next step is escalation to the User, whose options are raising `maxCharacters` (a configuration change) or a separate decision on the named seed text. This spec prescribes no seed deletion and no direct file edit as a normal remedy, and it infers no permission to remove seed from the ban on automatic truncation.
- Effect: `convert` lines receive managed prefixes; `seed` lines and blank lines stay byte-identical; one write; one revision; the result is `{revision, entries, counts, seed_characters, restSeedLines}`, with no line content returned or logged.
- Same validator and writer as `add`: the §8 budget rule on the final state, the seed check, the atomic write, and the operation record. No second writer.
- A line that begins `- [m:` but does not match the managed grammar is ambiguous: the file is refused with `INVALID_MEMORY_FILE`, nothing is written.
- Line numbers in a `migrate` request refer to the file as read at `expectedRevision`. The revision is compared with the current file before the write; this check and the replacement are not atomic across processes, so a write by another process between them is not detected (see the guarantee table). Drops remove lines, so the resulting line numbers differ from the request's; the result gives the resulting `line` of each converted entry.
- The marker is the only structural addition. A migrated file may have an empty managed section; no entry is fabricated to avoid it.

### 6b. Failure classes

- **A. Nothing written.** The failure came before the atomic replacement (validation, budget, revision check, temp-file write). Report "this operation did not replace the target". Another process or an external editor may still change the file, since cross-process exclusion is not guaranteed. Recovery: a new `read`, then a retry. A temp file may remain; removal is best effort (class D).
- **B. Uncertain commit point.** The failure came during or after the replacement, and it is not known whether the rename completed (for example an I/O error after the rename was issued). Report the state as UNCERTAIN, "committed or uncertain". The Actor must re-read (`read`) before any further write. Do not report "nothing written" without evidence.
- **C. Committed, with a secondary failure.** The replacement succeeded, and then the operation-log write or a follow-up failed. The write is COMMITTED: report the resulting revision and surface the secondary failure. It is not a failed write.
- **D. Cleanup failure.** The temp file was not removed. It is surfaced as a warning with its path. Removal is not promised. The original is either intact or already replaced, and the report says which.
- Same-process locking (`withPathLock`) covers the check and the write within one process only. Two processes can interleave between the revision check and the replacement; the revision check does not guarantee detection of all concurrent writes. This is a stated limit (see the guarantee table). **Failed write and successful but incorrect change.** A failed write is reported as an error (classes A, C or D above); the file is unchanged or the committed state is reported. A successful but incorrect change is not undone by the tool: there is no undo operation, and the correction is a new `replace` or `remove` by the Actor. Restoring an earlier state is possible only where the workspace provides history or a backup, which is unverified per workspace; no recovery guarantee is claimed. The tool reads no Git state and needs none.

## 7. Migration (Actor-owned, through the tool only)

1. The Actor calls `read`. A file without the marker (`legacy`) returns its non-blank lines with numbers.
2. The Actor reads the legacy lines and calls `migrate` once, naming every non-blank line with its disposition (`seed`, `convert` with an optional `category`, or `drop`), or with `restSeed: true` for the lines it leaves as seed; Jarvis cannot verify that the Actor read them before affirming `restSeed`. An Actor with only seed and references calls `migrate` with `restSeed: true` and a `newEntry` for its first fact.
3. Jarvis checks the request, assigns new ids to the `convert` lines, checks the §8 budget rule and the seed, writes atomically, and returns the new revision and the entries with their resulting line numbers.

**File formats.** A file is `managed` if and only if the marker line exists, and `legacy` otherwise; `read` reports the file format. `add` works only on a `managed` file, including one with an empty section. On a `legacy` file it returns `MIGRATION_REQUIRED`, which forces one Actor review of the existing lines before any entry is added. `migrate` is allowed only on a `legacy` file and its result is always a `managed` file (the marker is inserted; the section may be empty). Once the marker exists, `migrate` is refused (`NOT_LEGACY`). No operation removes the marker. Removing the last managed entry leaves the marker and an empty section, which is valid; `add` works there again. `migrate` and `add` share the validator and the writer (assignment §8.1).

Rules: explicitly initiated by the owning Actor; no automatic migration; no invented text (the line's statement is kept); the seed, Role Card and Skill references are preserved (the User's requirement; byte-for-byte is the proposed mechanism, for joint agreement); the expected revision is checked; a nonconforming file returns `INVALID_MEMORY_FILE` and nothing is written; a failed write is classed as A, B, C or D (§6b), not as an unconditional "original unchanged"; recovery follows §6b: after A, a new `read` and a retry; after B or C, a `read` first, and a destructive `migrate` is never replayed blindly. A nonconforming file blocks writes with `INVALID_MEMORY_FILE`; `read` still works and returns per-line diagnostics (line numbers and error class). The Actor stops and escalates to the User through the existing message mechanism, naming the file and the diagnostic. No direct edit by the Actor. Any repair is a separate User decision outside the MVP. Residual risk and the answer to Syspilot's objection (unrestricted add strands legacy lines): after a migrate with `restSeed`, the Actor has affirmed the remaining lines as seed, and Jarvis cannot verify that affirmation. Learned lines the Actor did not convert stay unmanaged. Once the marker exists, `migrate` refuses (`NOT_LEGACY`), so the tool cannot turn a seed line into an entry; the Actor can only state the text again with `add` (a new entry; the old seed line stays). OQ-10 is closed by the User: no operation converts legacy lines after migration; useful legacy knowledge is added with `add`, and legacy text is not active memory.

**Dispositions.** The Actor reads the legacy lines with `read` and reviews them, then gives every non-blank line one disposition in one `migrate` call: `seed`, `convert` (optional `category`), or `drop`. Jarvis applies them without judging content; there is no seed classifier (Project Manager's decision, KISS; ADR in the Jarvis Contract). A seed line cannot later become an entry: `migrate` refuses a managed file (`NOT_LEGACY`), so the Actor can only state the same text again with `add`; the old seed line stays and the text is duplicated. Accepted for the MVP; a mistaken `seed` is escalated to the User, and no tool operation changes it. Seed is counted in the single file budget (§8); the result reports the seed character total.

**Limits, stated honestly.** Jarvis cannot guarantee that the Actor classifies prose correctly. A line labelled `seed` is counted in the budget but not validated by Jarvis. Bounding seed content checks is Syspilot policy (lint on the commit path, detective only), not a Jarvis hook. OQ-6 is closed: the single file budget (§8) applies. Stated limits: a seed character total is an input-size proxy, not a measured startup token cost (that is a separate evaluation); a line labelled `seed` cannot be reliably re-classified or enforced afterwards; untracked external edits are not reliably detectable; the preservation of seed is the User's requirement, and its byte-level mechanism is for joint agreement.

**Who decides what.**

| Party | Decides or enforces |
|---|---|
| The Actor | reads the legacy lines with `read`, reviews each line, and gives each non-blank line one disposition (`convert` with optional `category`, `seed`, or `drop`) in one `migrate` call, or leaves the unnamed remainder to `restSeed` as its affirmation; chooses what to omit before the call |
| Jarvis (enforced) | disposition completeness (every non-blank line named once, or covered by `restSeed: true`; an unnamed line without `restSeed` is `INVALID_ENTRY`; unknown disposition is `INVALID_ENTRY`); the §8 budget rule; revision check; atomic write; `INVALID_MEMORY_FILE` and its diagnostics; the operation-record minimum |
| Syspilot (validated separately) | allowed category values; the commit-path lint, which flags unexpected seed prose and large seed blocks (detective only); the `Next` and `Action` category ban (OQ-7) |
| Not prevented | misclassification of prose as seed; direct edits of `context.md`; recovery of a dropped line (workspace-dependent, unverified) |

**Over-budget legacy migration (failure scenario).** A legacy file whose whole size is above the budget (for example about 6,000 characters of prose entries) may only shrink. Converting a line adds its managed prefix, so a `migrate` that converts every line is refused with `BUDGET_EXCEEDED` (`limit`: `file`) and nothing is written. The Actor's way out is in the same reviewed call: `drop` enough lines that the result is within the budget or not larger than the current file, naming every non-blank line. A later `replace` may shorten a statement; it is accepted only when it reduces the file or brings it within budget. Nothing is dropped silently: the Actor reads each omission before the call, and the result returns counts only, not the dropped text. The warning states that a dropped text may not be recoverable through the tool. If no `migrate` fits the rule (marker-overhead edge case, §6a), the refusal and escalation in §6a apply; the file is not changed.

**Result of `migrate`.** `{revision, entries: [{id, line}], counts: {convert, seed, drop}, seed_characters, restSeedLines}`, as in the operations table (`line` is the resulting line number of each entry, including the `newEntry`, if any; `restSeedLines` is 0 when `restSeed` is not used). No line content and no dropped text is returned or logged; the operation record keeps the minimum of section 11.

**Open question OQ-8 (closed).** Project Manager's KISS decision: the Actor chooses `seed`, `convert` or `drop` per non-blank line after reading; Jarvis has no structural or link-based seed classifier. The earlier structural rule is withdrawn. Reversible before Phase 1 (see the ADR in the Jarvis Contract).

Not achieved: whether a chosen line is useful;
 whether a category given by the Actor is correct; any prevention of a direct edit of `context.md`.

| Migrate property | Achieved by | NOT achieved |
|---|---|---|
| Actor-owned, through the tool | only the `migrate` op adds managed prefixes; it runs only on a call from an Actor chat (section 3) | a direct edit of `context.md` cannot be stopped |
| No automatic migration | nothing runs on `read`, startup, or compaction | another program could call the tool |
| No invented text | a chosen line keeps its statement; only a prefix is added | the truth of a category given by the Actor is not checked |
| Seed and useful entries preserved | unselected lines stay byte for byte | usefulness of a selected line is the Actor's judgement |
| Nonconforming files | `INVALID_MEMORY_FILE`; nothing is written; `read` still returns per-line diagnostics | the Actor stops and escalates to the User; no direct edit; repair is a User decision outside the MVP |
| Revision check | `expectedRevision` | an external editor between check and rename is not detected before the write |
| Recovery | as in §6b: class A `read` and retry; classes B and C `read` before any write; class D warning with the path | a crash during the rename is not covered (no `fsync`) |

## 8. Budget (decision 4)

- Unit: **characters** (Unicode code points), not entries.
- Default: **4,000** per Actor. Value is experimental.
- Setting: `jarvis.actors.memory.maxCharacters` (default 4000), resource scope, read by Jarvis (OQ-2 closed; User decision of 2027-01-02, option B).
- Unit and counting rule (one rule for every write and for `migrate`): code points of the whole `context.md` as UTF-8 text, counting every character of the seed, headings, references, the marker, managed entries, blank lines and line breaks.
- Write rule: a write is accepted iff the resulting size is at most `maxCharacters`, or at most the current size. Reductions are always allowed; an over-budget file is never truncated or deleted automatically; increases are refused until the file is within budget.
- Referenced files: a Role Card or Skill reference line in `context.md` counts as its own text; the content of the referenced external file is not counted against this budget. This counts the reference lines in `context.md`, not the external content; it amends assignment §6.1 for this case only, as the User's decision of 2027-01-02 (option B).
- The 4,000 default is the User's initial value and is experimental. Existing `context.md` files measure 131 to 1,719 characters.
- Enforcement: every write, including each `apply_delta` on its final state and each `migrate`, applies the write rule above. A refused write returns `BUDGET_EXCEEDED` (`limit`: `file`, with `current`, `resulting` and `budget`) and writes nothing. Reads always work.
- Boundary: the whole file. Seed is counted in the budget and is never rewritten, so its bytes are identical after every write. `add` and `replace` write managed lines only, and the result reports the seed total so the startup cost is visible (assignment §6.1). After migration, no memory-tool operation (`add`, `replace`, `remove`, `apply_delta`, `read`) creates unmanaged text. This is a property of the specified operations only: it is not a guarantee against external editors, direct edits, or Actor creation.

**Residual limits (named, not a claim of compliance).** The tool enforces: the marker boundary (exactly one marker; only blank and valid entry lines after it; no entry-like line before it); the entry grammar; the single file budget on every write (reductions allowed, increases refused while over budget); byte-preserved seed on `migrate` and on later writes; the revision check; the atomic write; ownership. It does not enforce: a misclassification of learned prose as seed at migration is no longer a budget bypass, because the seed is counted, but the prose is not validated semantically; direct edits outside the memory tool remain a known limit, detectable only by revision drift and the operation record (best effort); a direct edit can leave the file over budget, after which the next tool write accepts only writes that are not larger than the current file (reductions or equal size), until the file is within budget; there is no semantic validation of seed. Referenced external files are not counted. No text here claims that the no-bypass requirement is fully met.

## 9. Error codes

`UNKNOWN_ACTOR`, `PATH_REFUSED` (real path outside the Actor folder, or a dangling symbolic link), `REVISION_CONFLICT`, `NOT_FOUND_ENTRY`, `BUDGET_EXCEEDED` (`limit`: `file`, with `current`, `resulting` and `budget`), `INVALID_ENTRY` (empty text, newline in text, malformed category label), `INVALID_MEMORY_FILE` (details: not UTF-8; `managed_line_before_marker`; `unexpected_line_after_marker` (text after the marker that is neither blank nor a valid entry; nothing written; the Jarvis tool owns this structural check, while the Syspilot lint covers policy and semantics); `ambiguous_managed_line` or `malformed_managed_line`; `duplicate_id`; `marker_count` (more than one marker)), `MIGRATION_REQUIRED` (`add` on a file without the marker), `NOT_LEGACY` (`migrate` on a file with the marker), `WRITE_FAILED`.

Every `apply_delta` error also carries `index`: the zero-based position in `ops` of the first failing op.

## 10. Atomic writes and concurrency

Native functions reused: `canonicalPath` and `withPathLock` (`packages/core/src/engine/core/atomicWrite.ts`), `writeFileAtomicSync` (temp file plus rename, no `fsync`), `crypto` for revisions and ids, `getActorsDir()`, and the module logger pattern in `packages/core/src/engine/actors/actorAgent.ts`.

| Guarantee | MVP | Reason |
|---|---|---|
| Atomic replacement | provided | temp file plus rename in the same folder; no partial file for readers on one volume |
| Revision check | provided within one process | check and write under `withPathLock` |
| In-process concurrency | provided | `withPathLock` |
| Cross-process concurrency | not supported | in-memory locks only. The `.jarvis/actors` folder is shared by worktrees of one checkout; the real gap is two chats of one Actor in two processes. Different Actors write different files. The revision check detects only a write that lands after this call's read, so a window remains. |
| External editor interference | not supported | race between check and rename; detected on the next read only |
| Crash durability | not supported | `writeFileAtomicSync` has no `fsync` |
| Check-to-replace race between two processes | not protected | the revision check precedes the rename, but another process can replace the file in between; single-writer by role reduces the likelihood and is not a guarantee |
| Caller identity | enforced for the AHP family (`actorOfChat`) | residual limits in section 3 |

## 11. Operation record and bypass detection (decision 5)

- Record: `{actor, operation, previousRevision, resultingRevision, timestamp}`.
- Written only to the existing Jarvis logging infrastructure (the module's `LogOutputChannel`). No audit database, no event framework, no tamper-proof claim.
- Limits: the log is not a durable record; a pre-commit check (assignment §8.4 Level B) can use it only on the same machine and while the log exists, so Level B is best effort, with no durable or tamper-proof claim; pre-commit integration is used only where the runtime supports it and is not assumed. (`.jarvis/logs/` is transient, `packages/core/src/engine/core/configPaths.ts:182-196`).
- Detectable: tool calls of `jarvis_memory` (each writes a record). Best effort, on the next `read`: a revision that differs from the last recorded `resultingRevision` with no matching record.
- Not detectable: direct edits when no Jarvis read or write happens, edits by another program, deleted or rotated logs, and edits made outside an Actor chat.

## 12. Validation split (decision 7)

- Jarvis: Actor and path resolution, entry syntax (managed lines, id format and uniqueness, category label shape), revision check, budget count on the final state, atomic write, the operation record.
- Syspilot: allowed category values, source and open-decision requirements, content checks, security patterns, semantic review, Git commit-scope validation, and a lint on the commit path.
- The Syspilot lint host is **not verified** from the Jarvis checkout. Jarvis makes no claim that it enforces Syspilot policy. A minimal Syspilot lint is a Phase 1B item in Syspilot's repository; Jarvis provides the operation record and revisions for practical bypass detection (§11), with the limits stated there.

## 13. Native implementation

A new module `packages/core/src/engine/actors/actorMemory.ts` and its registration next to `createActorMessageTools`. No new dependency. Estimate and its basis: see the Jarvis Contract, section `### Implementation Effort Estimate`.

## 14. Open questions (owner named)

| ID | Question | Decider |
|---|---|---|
| OQ-1 | Allowed category values and their meaning (initial: Decision, Finding, Lesson); whether a category is carried at all | Syspilot |
| OQ-2 | Closed: one setting, `jarvis.actors.memory.maxCharacters` (default 4000), one budget over the whole file (User decision, option B, 2027-01-02) | Architects |
| OQ-3 | Closed: 16 lowercase hex digits (User decision 4) | Architects |
| OQ-4 | Source and owner: in-text tokens (proposed by Syspilot, for example `(src: <commit or path>)` and `(owner: <role>)` for open decisions); Jarvis treats the text as opaque and counts it | Syspilot; joint syntax agreement |
| OQ-5 | Lint host on the commit path | Project Manager and User |
| OQ-6 | Closed: no separate file-size value; the single whole-file budget (§8) applies | Architects |
| OQ-7 | Category ban (assignment §5.4: no `Next` or `Action` as a category): enforced by the Syspilot lint on the commit path, not by Jarvis; the gap stays until OQ-5 is decided | Syspilot |
| OQ-8 | Closed by Project Manager (KISS): the Actor gives `seed`, `convert` or `drop` per line after review; no structural classifier in Jarvis; reversible before Phase 1 | Project Manager (the User may reverse) |
| OQ-9 | Closed by the User's single budget: seed is counted in the file budget; no separate seed cap or `SEED_TOO_LARGE` error in the MVP | User |
| OQ-10 | Closed by the User: no operation converts legacy lines after migration; useful legacy knowledge is added with `add`; legacy text is not active memory | User |
