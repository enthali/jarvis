# Jarvis PIM

> **ALPHA.** Email triage is not part of a Jarvis PIM release; it
> remains in an externally maintained skill. Jarvis PIM never sends or deletes mail.

Jarvis Personal Information Manager — provider-agnostic categories, tasks,
Actor mail indicators, mail handling (never sending or deleting), and calendar
access (reading, writing your own appointments, and proposing meetings that only you can send).

Adds a **Categories** view to the Jarvis sidebar, a custom Task Editor for
`.jarvis-task` files, provider-driven flag, mail and bell icons on Actor nodes, the
`#jarvis_pim_mail` tool with the bundled `jarvis-pim-mail` skill, and the
`#jarvis_pim_calendar` tool. Provider extensions register capabilities
through `JarvisPimApi`.

## Features

- **Categories** view — appears when at least one category provider is registered, with a refresh icon in its title bar
- **Task Editor** and **Task View** — custom editor for `.jarvis-task` files and **Jarvis: Open Tasks** with filters, grouping by Actor and editing; each Actor gets a **Tasks** folder, a bell icon for overdue or soon-due tasks, and a **Tasks** sidebar view for tasks without an Actor; a `Lists` filter and `jarvis.pim.tasks.visible` choose the task lists, and `#jarvis_pim_task` can `open` a task, set its Actor `scope`, and use `lists`/`setVisible`.
- **Mail indicators on Actors** — registered mail providers supply unread and flag state for matching Actor names; PIM merges providers into one indicator per Actor, with an inline mail or flag button on the row that opens the Actor chat and sends a configurable message.
- **Mail tool** — `#jarvis_pim_mail` lists, reads, and discovers mail (`list`, `get` with attachment metadata and `isInline`, `search` by subject/sender/date across Inbox, Actor folders, and sent mail without body or archive search, `thread` for full conversations including sent replies, meeting invitations and cancellations with a `meeting` field, `@Sent` read-only sent items, `accounts`, `scopes`), saves attachments read-only (`saveAttachment` into a temp or workspace folder, never overwriting, capped at 25 MiB, refusing program/script files and S/MIME, never opening or executing saved files), and handles mail (`setRead`, `setFlag`, `ensureScope`, `assignScope` (the three also take `refs`, 1 to 50 mails, with a `succeeded`/`failed` result per mail), `createReplyDraft` (optional `cc`), `createForwardDraft` (to, cc, body; never sent), `reveal` with optional `unlock: true` when you explicitly want Outlook to prompt for a locked S/MIME mail's unlock/PIN — reads stay dialog-free and read S/MIME mail normally while an Outlook window shows it; sent mail is read-only for `setRead`, `setFlag`, and `assignScope`) across all registered mail providers; it never sends and never deletes mail, and a reply is only a draft for you to review. A tool call starts Outlook when needed; the indicator polling does not. See the [Jarvis PIM guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/pim.md).
- **Mail walkthrough** — the bundled `jarvis-pim-mail` skill walks you through open mail topic by topic with a recommendation and one-click decisions. Put your own rules in `.github/pim-mail/custom.md` in your workspace; Jarvis never overwrites it, so it survives updates.
- **Calendar tool** — `#jarvis_pim_calendar` reads your calendar across all registered calendar providers (`calendars`, `list` over a half-open `[from, to)` window defaulting to today plus 7 days and up to 92 days with recurring series expanded, `limit` 1–200 default 50, `scope` by Actor name, and `query` on subject or location, `get` for full body and attendees, `reveal` to open an event on your screen, `open` for the Calendar view, `setVisible` for the calendar allowlist, and `create`, `update`, `delete`, `setScope` for the Actor-Tag, `setCategories`; with `participants` a meeting, a change to a sent meeting or a cancellation is recorded as a waiting item for you to send); flat window lists are cached for up to 60 seconds, event text is treated as data never instructions, writes check for duplicates and stale changes and are re-read before success is reported, and no tool, command or API method sends invitations, cancels meetings for others, or answers them. See the [Jarvis PIM guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/pim.md).

- **Calendar view** — **Jarvis: Open Calendar** (also a Calendar button in the ACTORS title bar) opens a Day, Work Week, Week, Month, or Schedule calendar in an editor tab (all-day strip, events colored by Outlook category with an `@Actor` badge, Calendars, category and Actor filters, search, extra time zone columns, hover tooltip, detail with **Open in Outlook**, Actor actions to open its chat or ask it to prepare the meeting, **New**, edit and delete for appointments, meetings with participants, per-event time zones, recurring series scope, waiting-item review, and Accept, Tentative or Decline on invitations); invitations and cancellations leave Jarvis only when you click **Send to participants** or **Cancel meeting**. See the [Jarvis PIM guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/pim.md).

## Configuration

`jarvis.pim.calendar.visible` (workspace setting, not set by default) is the allowlist of visible calendars as `<provider>:<account>:<calendar>`: not set shows only `@Default` calendars, `[]` shows none. `jarvis.pim.tasks.visible` (workspace setting, not set by default) is the allowlist of visible task lists as `<provider>:<account>:<list>`: not set shows all lists, `[]` shows none. `jarvis.pim.mail.quickSendUnreadText` (default `new emails`) and `jarvis.pim.mail.quickSendFlaggedText` (default `new emails with Flags`) are the messages sent to an Actor by the inline mail and flag buttons on its row. `jarvis.pim.tasks.quickSendUrgentText` (default `please check overdue or due tasks`) and `jarvis.pim.tasks.quickSendSoonText` (default `please check upcoming tasks`) are the messages sent by the inline bell-dot button for overdue or due-today tasks and the inline bell button for tasks due within three days. `jarvis.pim.tasks.autoSaveDelaySeconds` (0 to 300, default `0` = off) saves Task View edits silently that many seconds after your last change. `jarvis.pim.defaultActor` (default empty = off; for example `Jarvis` or `Inbox`) names the default Actor that triages unassigned mail and receives mail sorting findings; when you set a name, PIM creates that Actor with a bundled triage workflow if it is missing (no chat is started). Provider configuration belongs to each provider extension. For classic Outlook
COM, install `enthali.jarvis-pim-outlook-com`.

## Requirements

- `enthali.jarvis-core` (Jarvis Core) must be installed.
