---
description: "Governs exclusive shared-resource coordination (crews, branches, test hardware) via Admin@ for every Jarvis actor."
applyTo: "**"
---
# Unified Resource Semaphore

`Admin@` (root `Admin`) coordinates exclusive shared resources across worktrees through a single message-based FIFO semaphore. Live lock state lives only in git-ignored `.syspilot/resources.md` in the root workspace (`@`), read and written exclusively by `Admin@` so lock traffic leaves every working tree clean and keeps `development` stationary.

## Managed Resources

- **Crews:** `Crew1`, `Crew2` (and any overflow `CrewN`), or `crew` to request the next free execution crew.
- **Shared branch:** `development`. Active `feature/*` branches are not requested separately; each is bound 1-to-1 to a granted `<CrewN>` via `REGISTER`.
- **Exclusive host test environments (`hw-*`):** `hw-outlook-com` (classic Outlook COM/MAPI profile), `hw-win-sandbox` (Windows Sandbox VM), `hw-edh` (shared-profile Extension Development Host), and any registered `hw-*` resource.

## Message Verbs

Send semaphore verbs to `Admin@` (`Admin` when already in `@`). Every verb is idempotent:

- `REQUEST <resource> FOR <contract>` — request Contract-scoped exclusive access naming the Change, Process Change, or Release slug (use `REQUEST crew FOR <contract>` for the next free crew). `Admin@` replies `GRANTED <resource>` (with the concrete `<CrewN>` name for `crew`) immediately when free or already held for the same `<contract>`; when held elsewhere, `Admin@` appends the requester to the resource's FIFO queue and wakes it with `GRANTED <resource>` on release. While waiting for `GRANTED`, end your turn cleanly and stay idle.
- `REGISTER <feature-branch> <CrewN>` — sent by `Project Manager@` only after `GRANTED <CrewN>` has arrived, recording which `feature/*` branch is bound to that granted crew in `.syspilot/resources.md` (`Admin@` rejects `REGISTER` if `<CrewN>` is not held for the caller's Contract or `<feature-branch>` is already bound elsewhere). Needs no separate `GRANTED` wait.
- `UNREGISTER <feature-branch>` — remove a retired `feature/*` branch binding at closure, after the `closed` Contract commit on `development` exists.
- `RELEASE <resource>` — release exclusive access only after all guarded writes and commits (including the `closed` Contract commit on `development`) exist; `Admin@` grants the resource to the next queued requester or marks it `FREE`.

## Grant Scope And Resource Discipline

- **Single crew grant (`GRANTED <CrewN>`):** One `GRANTED <CrewN>` for `<contract>` authorizes `Project Manager@`'s initial dispatch writes inside `<CrewN>` (creating `feature/*` and committing the initialized Contract), the `REGISTER <feature-branch> <CrewN>` binding, and every subsequent write on that `feature/*` branch inside `<CrewN>` by whichever actor currently holds `Current responsibility` for `<contract>`, until `Project Manager@` sends `RELEASE <CrewN>` after committing closure on `development`.
- **Shared `development` grant (`GRANTED development`):** Only `Project Manager@` and `Release@` request `development`. While `Project Manager@` or `Release@` holds `GRANTED development FOR <contract>`, that grant authorizes every `development` write for `<contract>` by its holder and by any artifact owner currently holding `Current responsibility` for `<contract>` (for example during a Release Contract handoff on `development`), and is held until the final `development` commit (including header Status `closed`, and push for a Release) exists before `RELEASE development` is sent.
- **Hardware locks (`hw-*`):** Hold `GRANTED <hw-*>` before running against any `hw-*` resource, and send `RELEASE <hw-*>` immediately after the test run — always before `User Validation`, `Public content approval`, or `Project Manager@` integration.
- **Addressing:** In Changes and Process Changes, crew actors (`<Role>@CrewN`) work strictly on their crew's `feature/*` branch; in every Contract, crew teammates address each other inside their crew by bare `<Role>` and root actors as `Project Manager@`, `Admin@`, and `Release@`.
