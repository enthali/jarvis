# Jarvis PIM

Jarvis PIM (`enthali.jarvis-pim`) is the provider-agnostic Personal Information Manager for categories, tasks, and Actor mail indicators. It requires [Jarvis Core](core.md) and exports `JarvisPimApi` so separate provider extensions can register capabilities dynamically. Classic Outlook COM integration lives in the companion extension **Jarvis PIM — Outlook COM** (`enthali.jarvis-pim-outlook-com`), which depends on `enthali.jarvis-pim`.

> **EXPERIMENTAL.** Email triage is not part of a Jarvis PIM release; it
> remains in an externally maintained skill.

## Categories

A **Categories** view in the Jarvis sidebar appears automatically whenever at least one category provider is registered through `JarvisPimApi`.

With **Jarvis PIM — Outlook COM** (`enthali.jarvis-pim-outlook-com`), categories are off by default. To use them, set both `jarvis.outlook.enabled` and `jarvis.outlook.categories.enabled` to `true`. Toggling either setting registers or removes the Outlook category provider immediately without reloading the window. The former setting `jarvis.pim.showCategories` no longer exists and is not migrated; if you had it on, set `jarvis.outlook.categories.enabled` to `true`.

## Tasks

A custom Task Editor opens `.jarvis-task` files and routes reads and saves through registered task providers.

With **Jarvis PIM — Outlook COM**, Outlook as a task source is off by default. Turn on `jarvis.outlook.enabled` to use it; `jarvis.outlook.tasks.enabled` (default `true`) controls the tasks provider separately, so you can switch tasks off without turning off the rest of the Outlook integration.

## Mail indicators on Actors

Registered mail providers supply unread and pending follow-up flag counts for matching Actor names, and Jarvis PIM merges them into one indicator per Actor in the ACTORS view.

With **Jarvis PIM — Outlook COM** and `jarvis.outlook.enabled` on, an Actor in the ACTORS view shows an icon when Outlook has a mail folder with the Actor's name directly under your default Inbox. The folder name must match the Actor's name exactly, including case, and a folder nested deeper in the Inbox does not count. For an Actor that works in a Git worktree, the name includes the worktree, so its Inbox subfolder must be called `alice@feature-x`, while the same-named Actor of the workspace keeps using `alice`; the two do not collide. If two Actors have the same name, neither shows an icon.

- A **flag** icon means the folder holds at least one mail with a pending follow-up flag, read or unread. A completed or cleared flag does not count.
- A **mail** icon means the folder holds unread mail and no pending follow-up flag.
- An Actor shows only one icon. Chat activity (Error, Waiting, Working) comes first, then the recording mark, then the flag, then the mail icon. When a higher icon ends, the next one that still applies appears.
- When priority sorting (**Priority + Alphabetical** or **Priority + Last Active**) is active in the ACTORS view (see the [Core guide](core.md)), flagged Actors sort ahead of Actors with unread mail only, and both sort ahead of idle Actors without indicators.

The icons are not live. Jarvis PIM starts once VS Code has finished starting, so the icons appear without opening any PIM view. With **Jarvis PIM — Outlook COM**, Jarvis reads Outlook then, after every scan of the ACTORS view (the background rescan, see `jarvis.scanInterval`, and the manual rescan) and when you change `jarvis.outlook.enabled`, which takes effect without a reload. Jarvis only reads: it never marks mail read, never sets or completes a flag, and never changes folders. To keep the unread icon timely, the flag check has a time budget; if it is skipped or fails for a folder, that folder can show only the mail icon (when it has unread mail) until the next read, and a line is written to the log. It does not start Outlook; if Outlook is not running or cannot be read, no icon is shown and no message appears. Without `enthali.jarvis-pim` (or any registered mail provider), no Actor shows these icons.

## Configuration

`enthali.jarvis-pim` has no settings of its own; provider settings belong to each provider extension.

For **Jarvis PIM — Outlook COM** (`enthali.jarvis-pim-outlook-com`), settings are listed in **Settings** under **Jarvis PIM — Outlook COM** and start with `jarvis.outlook`:

| Setting | Default | Description |
|---------|---------|-------------|
| `jarvis.outlook.enabled` | `false` | Enable Outlook COM integration (Windows with Outlook Classic), including the flag and mail icons on Actors. When disabled, no Outlook COM calls are made. |
| `jarvis.outlook.categories.enabled` | `false` | Enable the Outlook Categories integration (category provider and Categories view). Effective only when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.tasks.enabled` | `true` | Enable the Outlook Tasks integration. Effective only when `jarvis.outlook.enabled` is `true`. |
