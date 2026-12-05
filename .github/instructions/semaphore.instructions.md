---
description: "Governs exclusive shared-resource coordination (crews, branches, test hardware) via Admin@ for every Jarvis actor."
applyTo: "**"
---
# Unified Resource Semaphore

`Admin@` (root `Admin`) coordinates exclusive shared resources across worktrees through a single message-based FIFO semaphore. Live lock state lives only in git-ignored `.syspilot/resources.md` in the root workspace (`@`), read and written exclusively by `Admin@` so lock traffic leaves every working tree clean and keeps `development` stationary.

## Managed Resources

- **Crews:** `Crew1`, `Crew2` (and any overflow `CrewN`), or `crew` to request the next free execution crew.
- **Shared branches:** `development` and `main`. Active crew branches (`feature/*` and `release/v{version}`) are not requested separately; each is bound 1-to-1 to a granted `<CrewN>` via `REGISTER` (at most one `release/*` branch may be bound at any time, serializing Releases from initialization through closure while leaving other crews free for concurrent Changes and Process Changes).
- **Exclusive host test environments (`hw-*`):** `hw-outlook-com` (classic Outlook COM/MAPI profile), `hw-win-sandbox` (Windows Sandbox VM), `hw-edh` (shared-profile Extension Development Host), and any registered `hw-*` resource.

## Message Verbs

Send semaphore verbs to `Admin@` (`Admin` when already in `@`). Every verb is idempotent:

- `REQUEST <resource> FOR <contract>` — request Contract-scoped exclusive access naming the Change, Process Change, or Release slug (use `REQUEST crew FOR <contract>` for the next free crew). `Admin@` replies `GRANTED <resource>` (with the concrete `<CrewN>` name for `crew`) immediately when free or already held for the same `<contract>`; when held elsewhere, `Admin@` appends the requester to the resource's FIFO queue and wakes it with `GRANTED <resource>` on release. While waiting for `GRANTED`, end your turn cleanly and stay idle.
- `REGISTER <branch> <CrewN>` — sent by `Project Manager@` only after `GRANTED <CrewN>` has arrived, recording which crew branch (`feature/*` or `release/v{version}`) is bound to that granted crew in `.syspilot/resources.md` (`Admin@` rejects `REGISTER` if `<CrewN>` is not held for the caller's Contract, `<branch>` is already bound elsewhere, or `<branch>` is `release/*` while another `release/*` branch is already registered). Needs no separate `GRANTED` wait.
- `UNREGISTER <branch>` — remove a retired `feature/*` or `release/v{version}` branch binding at closure, after the `closed` Contract commit on `development` exists.
- `RELEASE <resource>` — release exclusive access only after all guarded writes and commits (including the `closed` Contract commit on `development`, and push for a Release) exist; `Admin@` grants the resource to the next queued requester or marks it `FREE`.

## Grant Scope And Resource Discipline

- **Single crew grant (`GRANTED <CrewN>`):** One `GRANTED <CrewN>` for `<contract>` authorizes `Project Manager@`'s initial dispatch writes inside `<CrewN>` (creating `feature/*` or `release/v{version}` from `development` and committing the initialized Contract), the `REGISTER <branch> <CrewN>` binding, and every subsequent write on that branch inside `<CrewN>` by whichever actor currently holds `Current responsibility` for `<contract>` until `Project Manager@` sends `RELEASE <CrewN>` after committing closure on `development`.
- **Shared `development` grant (`GRANTED development`):** Only `Project Manager@` requests `development`. For a Release, `Project Manager@` acquires `GRANTED <CrewN>` **first** (never holding `development` while waiting for a free crew), then acquires `GRANTED development FOR release-v{version}` solely to snap `Change Inventory`, cut `release/v{version}` from a stationary `development`, and commit the proposed Contract on `release/v{version}`, and immediately sends `RELEASE development` **before** waiting on the User-owned `Release start` gate so `development` remains free during User review, preparation, preflight, and publication. At closure of any Contract, `Project Manager@` acquires `GRANTED development FOR <contract>` for integration (or, for a Release, back-merging that Release's recorded `<main commit>` into `development`) and closure, and holds it until the final `development` commit (including header Status `closed`, and push for a Release) exists before `RELEASE development` is sent.
- **Shared `main` grant (`GRANTED main`):** Only `Admin@CrewN` requests `main`, during Release `Publication` (`REQUEST main FOR release-v{version}`). `Admin@CrewN` holds `GRANTED main` while checking out `main` inside `CrewN`, fast-forwarding from `origin/main`, verifying version monotonicity against `main`, squash-merging `release/v{version}`, tagging, pushing `main` and the tag, and switching `CrewN` back to `release/v{version}` before sending `RELEASE main`.
- **Hardware locks (`hw-*`):** Hold `GRANTED <hw-*>` before running against any `hw-*` resource, and send `RELEASE <hw-*>` immediately after the test run — always before `User Validation`, `Public content approval`, or `Project Manager@` integration.
- **Addressing:** Crew actors (`<Role>@CrewN`) work strictly on their crew's bound `feature/*` or `release/v{version}` branch (plus `main` while holding `GRANTED main` during Release publication); in every Contract, crew teammates address each other inside their crew by bare `<Role>` and root actors as `Project Manager@` and `Admin@`.
