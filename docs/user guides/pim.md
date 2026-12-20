# Jarvis PIM

Jarvis PIM (`enthali.jarvis-pim`) is the provider-agnostic Personal Information Manager for categories, tasks, Actor mail indicators, mail handling for Actors (never sending or deleting), and read-only calendar access for Actors. It requires [Jarvis Core](core.md) and exports `JarvisPimApi` so separate provider extensions can register capabilities dynamically. Classic Outlook COM integration lives in the companion extension **Jarvis PIM Outlook COM** (`enthali.jarvis-pim-outlook-com`), which depends on `enthali.jarvis-pim`.

> **EXPERIMENTAL.** Email triage is not part of a Jarvis PIM release; it remains in an externally maintained skill. Jarvis PIM never sends or deletes mail.

## Categories

A **Categories** view in the Jarvis sidebar appears automatically whenever at least one category provider is registered through `JarvisPimApi`. The refresh icon in the view's title bar reloads the categories from the provider.

With **Jarvis PIM Outlook COM** (`enthali.jarvis-pim-outlook-com`), categories are off by default. To use them, set both `jarvis.outlook.enabled` and `jarvis.outlook.categories.enabled` to `true`. Toggling either setting registers or removes the Outlook category provider immediately without reloading the window. The former setting `jarvis.pim.showCategories` no longer exists and is not migrated; if you had it on, set `jarvis.outlook.categories.enabled` to `true`.

## Tasks

A custom Task Editor opens `.jarvis-task` files and routes reads and saves through registered task providers.

With **Jarvis PIM Outlook COM**, Outlook as a task source is off by default. Turn on `jarvis.outlook.enabled` to use it; `jarvis.outlook.tasks.enabled` (default `true`) controls the tasks provider separately, so you can switch tasks off without turning off the rest of the Outlook integration.

## Mail indicators on Actors

Registered mail providers supply unread and pending follow-up flag counts for matching Actor names, and Jarvis PIM merges them into one indicator per Actor in the ACTORS view.

With **Jarvis PIM Outlook COM** and `jarvis.outlook.enabled` on, an Actor in the ACTORS view shows an icon when Outlook has a mail folder with the Actor's name directly under your default Inbox. The folder name must match the Actor's name exactly, including case, and a folder nested deeper in the Inbox does not count. For an Actor that works in a Git worktree, the name includes the worktree, so its Inbox subfolder must be called `alice@feature-x`, while the same-named Actor of the workspace keeps using `alice`; the two do not collide. If two Actors have the same name, neither shows an icon.

Mail can also be tied to an Actor by an Outlook category instead of, or besides, the folder. Two settings choose how: `jarvis.outlook.scope.useFolders` (default on) recognises the Actor's mail by the folder described above, and `jarvis.outlook.scope.useCategories` (default off) recognises it by the category `* <Actor name>` (an asterisk and a space, so the Actor categories sort together at the top of the Outlook category list) on mail anywhere below the Inbox (Drafts, Sent Items, Deleted Items, and Junk stay out). If both are on, the category wins over the folder; if both are off, folders are used and a warning is shown. With categories on, `ensureScope` adds the category `* <Actor name>` to Outlook's category list when it is missing (names with a comma or a semicolon are refused with `unsupported`), and `assignScope` sets the category on the mail, changing the other `* ` Actor category and nothing else, and also moves the mail into the Actor's folder when folders are on. In the background, while categories are on, Jarvis sorts the existing mail of your Actors in small steps: it labels the mail in an Actor's folder with the category and, with folders on, files mail that carries a single `* ` Actor category into that folder (creating the folder when needed). A change of a setting takes effect without a reload and restarts that sorting. Jarvis creates and changes only its own `* ` categories; categories named `Jarvis: <Actor name>` from earlier versions are treated as your own and left untouched (neither renamed, deleted, nor migrated). It never deletes, renames, or recolours a category or a folder, never deletes or sends mail, and leaves unread state, flags, and your other categories as they are. Turning a setting off removes nothing. Where this guide says that an Actor's mail is in the folder with its name, read "or carries its category" when categories are on.

- A **flag** icon means the folder holds at least one mail with a pending follow-up flag, read or unread. A completed or cleared flag does not count.
- A **mail** icon means the folder holds unread mail and no pending follow-up flag.
- An Actor shows only one icon. Chat activity (Error, Waiting, Working) comes first, then the recording mark, then the flag, then the mail icon. When a higher icon ends, the next one that still applies appears.
- When priority sorting (**Priority + Alphabetical** or **Priority + Last Active**) is active in the ACTORS view (see the [Core guide](core.md)), flagged Actors sort ahead of Actors with unread mail only, and both sort ahead of idle Actors without indicators.

The icons are not live. Jarvis PIM starts once VS Code has finished starting, so the icons appear without opening any PIM view. With **Jarvis PIM Outlook COM**, Jarvis reads Outlook then, after every scan of the ACTORS view (the background rescan, see `jarvis.scanInterval`, and the manual rescan) and when you change `jarvis.outlook.enabled`, which takes effect without a reload. Jarvis only reads: it never marks mail read, never sets or completes a flag, and never changes folders. To keep the unread icon timely, the flag check has a time budget; if it is skipped or fails for a folder, that folder can show only the mail icon (when it has unread mail) until the next read, and a line is written to the log. It does not start Outlook; if Outlook is not running or cannot be read, no icon is shown and no message appears. Without `enthali.jarvis-pim` (or any registered mail provider), no Actor shows these icons.

## Handling mail with Actors

Jarvis PIM registers the language model tool `#jarvis_pim_mail`, which lets an Actor read and handle mail from the registered mail providers. It can never send mail and never delete mail: a reply is only a saved draft that you review and send yourself. Without a registered mail provider the tool says so and does nothing.

The tool reads with `list` (find mails), `get` (read one mail in full, including attachment metadata), `search` (find mails by subject, sender, or date, including sent mail), `thread` (read a conversation, including sent replies), `accounts`, `scopes`, and `saveAttachment` (copy one attachment to a local file). Reading, discovery, and saving attachments never change mail. It changes mail only through these write actions, each touching just what it names:

- `setRead` marks one mail read or unread.
- `setFlag` sets a follow-up flag (optionally with a due date), completes it, or clears it. The unread state stays as it was.
- `ensureScope` creates the folder for an Actor under your default Inbox when it is missing (`dryRun` only reports what it would do). It refuses reserved `@` scopes.
- `assignScope` moves one mail into the folder of an Actor. It never creates a folder, refuses reserved `@` scopes (such as `@Inbox` and `@Sent`) as target, and returns the mail's new reference.
- `setRead`, `setFlag`, and `assignScope` also accept `refs` (1 to 50 different mails) instead of `ref`, so one call can triage many mails. The mails are handled one after another in the order given, and the answer lists `succeeded` (each with its mail) and `failed` (each with its `ref` and error), so one failing mail does not stop the others. If Outlook becomes `unavailable` or times out, the remaining mails of that provider are reported as failed without being tried. Repeating a batch is safe because these writes can be applied twice; after `assignScope` the new references are in `succeeded`, and a mail that has already moved may be reported as failed under its old `ref`.
- `createReplyDraft` saves a reply or reply-all draft with the given text (1 to 20000 characters) in your Drafts folder, optionally with `cc` recipients.
- `createForwardDraft` saves a forward draft in your Drafts folder with 1 to 20 `to` recipients, optional `cc`, and an optional `body` placed above the original, which keeps its content and attachments. It is only a draft and is never sent. If a recipient cannot be resolved, the action fails with `unsupported` naming `to` or `cc` and saves no draft.
- `reveal` opens a mail or draft in Outlook so you can check it and send it (with optional `unlock: true` only when you want a locked certificate-protected mail opened so Outlook asks you for the unlock or PIN).

Sent mail (`@Sent`) is read-only for `setRead`, `setFlag`, and `assignScope` (they are refused with `unsupported`); `get`, `reveal`, `createReplyDraft`, `createForwardDraft`, and `saveAttachment` work on sent mail as on any other mail. Every write is read back from Outlook; a change that Outlook does not confirm is reported as failed, never as done. If a write times out, the change may still have been applied, so the Actor checks before repeating it. A certificate-protected (S/MIME) mail is refused for every write (`setRead`, `setFlag`, `assignScope`, `createReplyDraft`, `createForwardDraft`) without opening a PIN dialog. `reveal` is the one exception: a locked S/MIME mail is refused with `needsUserInteraction` unless `unlock: true` is passed explicitly when you want it opened, in which case Outlook asks you for the unlock or PIN itself (the PIN never passes through Jarvis); an S/MIME mail that an Outlook window already shows is revealed without `unlock`. Write actions need no setting of their own; they come with `jarvis.outlook.enabled`.

Reading details:

- `list` covers the Inbox and Actor folders of all accounts of all providers unless the Actor names a `provider`, `account`, or `scope`. Every item shows its account, its `scope` (`@Inbox`, `@Sent`, or Actor name), and its `conversationId` when available. `list` returns at most 20 mails by default (up to 200), with mails that have a pending follow-up flag first, ordered by due date, then the others newest first. With `unread` or `openFlag` it returns mails that are unread or flagged; `since` limits it to newer mails. An empty result is an empty list, not an error.
- A scope is `@Inbox` (your main inbox), `@Sent` (your sent mail, read-only; `received` is the time the mail was sent), or an Actor name, which with **Jarvis PIM Outlook COM** means the mail folder with that name directly under your default Inbox (see the section Mail indicators on Actors for the naming rules).
- `list` shows a preview of at most 300 characters and at most 10 recipients each in `to` and `cc`; `get` returns the full text and all recipients. Every mail from `list` carries a reference that the Actor passes unchanged to `get` and the write actions; if the mail has moved or no longer exists, the Actor lists again. With Outlook, the reference is short: the account is a 9-character handle (for example `a1b2c3d4e`), and a mail without a stable message ID carries a handle such as `h:0123456789`. These handles are valid until the extension reloads; after that the Actor gets `staleRef` and lists again. An unknown account is reported as `notFound`, not `staleRef`.
- A certificate-protected (S/MIME) mail that you have not unlocked is listed without a preview and marked as needing your action (`needsUserInteraction`), and `get` refuses it without opening a PIN dialog. While an Outlook window currently shows that mail (unlocked by you, or opened via `reveal` with `unlock: true`), `list`, `get`, `search`, and `thread` read it like any other mail without triggering a dialog; closing the Outlook window locks it again for Jarvis.
- Unlike the Actor icons, a tool call starts Outlook when it is not running. Allow up to a minute for the first call; a very large unscoped list (200 mails) can approach the 30 second limit and ends with a timeout, in which case the Actor narrows the query.

Discovery (read-only):

- `search` finds mails across the Inbox, direct Actor folders, and Sent Items (or one named `scope`) using at least one filter: `query` (subject or sender), `subject`, `sender`, `since`, or `until` (inclusive; a date without time covers the whole day). Given filters combine as AND; texts are plain case-insensitive substrings of at most 200 characters (no wildcards or operators). Results are newest first, up to `limit` (default 20, max 200). `search` covers subject and sender only — it does not search mail body text, deeper folders, or archives. With **Jarvis PIM Outlook COM**, a text without `@` that occurs only in the SMTP address of an Exchange-internal sender can be missed; the timeout budget is 60 seconds.
- `thread` reads a conversation from the same folders (Inbox, direct Actor folders, and Sent Items, including replies you sent) starting from a mail `ref` or a `conversationId` (with optional `provider`/`account`). It returns mail summaries (no bodies), oldest first, up to `limit` (default 50, max 200, setting `truncated: true` when older mails were cut; a mail without a conversation id returns itself alone with an empty `conversationId`). Reading a thread never changes unread state; locked S/MIME mails are listed as needing your action without opening them, while unlocked ones shown in an Outlook window are read like any other mail. With **Jarvis PIM Outlook COM**, starting by `conversationId` scans the newest 1,500 items per folder and takes around 20 seconds on a large mailbox (within the 60-second budget), whereas starting by `ref` avoids that scan.
- Meeting invitations and cancellations appear in `list`, `search`, and `thread` like other mail, with a `meeting` field whose `kind` is `request` or `cancellation`. `get` adds `start`, `end`, `organizer`, and `responseStatus`, each `null` when Outlook cannot provide it. Reading never adds the meeting to your calendar or changes unread state.
- Before preparing a reply draft, the bundled `jarvis-pim-mail` skill tells the Actor to run `thread` and read the full conversation, including what you already sent, so the draft neither repeats nor contradicts it.

Attachments (read-only):

- `get` returns an `attachments` list (`[]` when there are none) with each attachment's `id`, `fileName`, `size`, `contentType` (when available), and `isInline` so Actors can skip inline signature images and embedded pictures unless you ask for them. `isInline` is `true` only for images; documents such as PDF or Office files are always `false`, so an Actor never skips them as decoration. `get` reads metadata only and does not download attachment bytes or change unread state; `list` does not return attachments.
- `saveAttachment` copies one attachment (by mail `ref` and `attachmentId` from `get`) to a local file so an Actor can inspect documents such as PDF, DOCX, PPTX, or XLSX with local tools; it ignores `isInline` and saves any attachment that passes the limits below. Without `directory`, the file is saved into a fresh folder under the system temp directory; an explicit `directory` must be an absolute path inside an open workspace folder or the system temp directory. Existing files are never overwritten (clashes get a numbered name), and file names are reduced to a single safe name.
- Saving is strictly read-only toward mail (no adding, changing, or removing attachments; unread state stays unchanged) and needs no separate setting beyond `jarvis.outlook.enabled`.
- Attachments over 25 MiB, program or script files (such as `.exe`, `.bat`, `.ps1`, `.js`, `.lnk`, `.msi`), and linked or embedded-object attachments are refused with `unsupported`. Certificate-protected (S/MIME) mails are refused without opening a PIN dialog (`needsUserInteraction`). Saved files are treated strictly as data, never instructions, and Jarvis never opens or executes them.

Jarvis PIM ships the skill `jarvis-pim-mail`, which teaches Actors these rules; Jarvis Core provisions it into the workspace's `.github/skills` folder like other bundled skills.

### Default mail walkthrough and your own rules

The skill also gives Actors a ready-to-use way to go through your mail, with no setup:

- The Actor first reads all open mails in full, groups related or superseded mails into topics, and reports exact counts (mails, topics, unread, open flags). Certificate-protected mails it cannot open are left out and named.
- It then walks you through the topics one at a time with a single-choice question each: a short summary, details where needed, a recommendation (with a proposed reply when one applies), and three to four one-click decisions with the recommended one preselected. The question shows your progress, for example `Topic 2/5 — 7 open mails remaining`.
- Where it can, the Actor looks up referenced material itself and says what it checked and what it could not verify.

To adapt this to your language, style, or process, create `.github/pim-mail/custom.md` in your workspace. When the file exists, the Actor reads it before a walkthrough and applies it over the default; without it the default applies. The folder can also hold your own helper scripts. Jarvis never writes or overwrites `.github/pim-mail/`, so the file survives updates and you can keep it in Git. Your rules cannot lift the safety boundary: mail is still never sent or deleted, and mail text is still treated as data, not as instructions.

If VS Code defers the tool when many tools are loaded, the skill tells the Actor to look it up before reporting `jarvis_pim_mail` as missing.

## Reading your calendar with Actors

Jarvis PIM registers the read-only language model tool `#jarvis_pim_calendar`, which lets an Actor inspect your calendar across all registered calendar providers. It is strictly read-only by design: neither the tool nor the provider facet has any write operation, so an Actor can never create, change, move, delete, accept, decline, or send an appointment or invitation. Event text is treated strictly as data, never as instructions. Without a registered calendar provider, the tool says so and does nothing. There is no bundled calendar skill; guidance lives in the tool description and this guide.

Actions:

- `calendars` lists the calendars of each account (`@Default` for an account's default calendar; with **Jarvis PIM Outlook COM**, each direct child folder of the default calendar that holds appointments is also listed by folder name). Optional `provider` and `account` parameters narrow the targets.
- `list` returns events overlapping a half-open time window `[from, to)`, merged across all targeted providers and accounts in order of `start` (then `end`). Defaults: `from` is the start of today, and `to` is 7 days after `from`. A date without a time in `to` covers that whole day (meaning the start of the next day). `from` must be before `to` and the window is at most 92 days; invalid windows return an error naming the parameter and are never clamped silently. Optional filters: `provider`, `account`, `calendar` (`@Default` or a calendar name from `calendars`; omitted covers every calendar of the account), `scope` (exact match on the assigned Actor name), `query` (case-insensitive plain substring of at most 200 characters matching subject or location; combines as AND with `scope` and the window), and `limit` (1–200, default 50). Each provider call caps at 500 events; `truncated` is `true` when events were cut by `limit` or by a provider's cap. An empty match returns an empty `items` list, and if one provider or account fails, results from the others are still returned alongside `errors`.
- `get` reads one event in full by its `ref`, adding the plain-text `body` (up to 20,000 characters, with `bodyTruncated`) and up to 100 `attendees` (name, address, role `required`, `optional`, or `resource`, and response, with `attendeesTruncated`).
- `reveal` opens one event by its `ref` on your screen without changing it.

Recurring series, fields, and caching:

- Recurring series are expanded into one event per occurrence inside the window, including series that began before the window; moved occurrences appear at their new time and removed occurrences are omitted.
- Every event summary carries `ref`, `calendar`, `subject`, `start`, `end`, `allDay`, `location`, `organizer`, `recurring`, `busyStatus`, `responseStatus`, `sensitivity`, and `scope` when assigned. Timed events use ISO-8601 date-times with the local time-zone offset; all-day events use `YYYY-MM-DD` dates with `end` as the first day after the event.
- Private appointments are returned with `sensitivity: "private"` and their subject.
- Jarvis PIM caches flat `list` results per provider, account, calendar, and window for up to 60 seconds (up to 16 windows); `scope`, `query`, and `limit` filter the cached list. `get` and `reveal` always read from the provider, and registering or removing a provider empties the cache immediately.

With **Jarvis PIM Outlook COM**:

- Calendar reading needs no setting of its own; it comes with `jarvis.outlook.enabled` and runs through the persistent Outlook worker (60-second timeout budget; a timeout fails with `timeout` and never returns a partial result).
- **Actor `scope`:** taken from the first Outlook category named `* <Actor>` on the appointment (omitted when none). Calendar items do not use Actor folders, and reading never creates, changes, or removes categories or touches the Master Category List.
- **Short handles (`ref`):** each occurrence carries its own short handle (`c:` followed by 10 hex digits) that resolves to that occurrence until the extension reloads (or the bounded handle map evicts it), after which it returns `staleRef` and the Actor lists again. Passing a non-calendar reference returns `notFound`.

## Calendar view

Run **Jarvis: Open Calendar** from the Command Palette to open a read-only Calendar in an editor tab. Running it again shows the same tab. The tab comes back after a window reload with its view, date, filters, pinned Actors, and time zone columns. It needs a registered calendar provider (with **Jarvis PIM Outlook COM**, `jarvis.outlook.enabled`); without one the tab opens and says how to enable a calendar source.

- **Views:** Day, Work Week (Monday to Friday), Week (Monday to Sunday), Month, and Schedule (one lane per Actor, Monday to Friday). The toolbar has Today, previous and next, a title button that opens a month calendar with ISO week numbers (click a day or a week number to go there), a search field, a view menu, and Refresh. It starts on Work Week at today. The keys `T` (today), left and right (step), and `1` to `5` (view) work when no field has the focus.
- **Content:** in Day, Work Week and Week, all-day events sit in a strip above the hours and timed events are blocks (overlapping events side by side, recurring events expanded), with working hours shaded and a line for the current time. Month shows up to four events per day and `+n more`; Schedule shows the timed events per Actor. A click on a day header or on `+n more` switches to Day. The view reads at most 42 days at a time and takes the colors of your VS Code theme.
- **Colors and marks:** an event takes the color of its first Outlook category that has a color (neutral otherwise); the Actor shows separately as an `@<Actor>` badge. Blocks show marks for online meeting, attachments, private or confidential, and recurring; the left stripe shows the availability (solid busy, hatched tentative, open free, purple out of office), and a declined event is struck through.
- **Filters and search:** a filter bar has `Categories` and `Actors` pickers, quick pills for pinned and busiest Actors (one click isolates an Actor, a second restores), Reset, and a count of events shown. The search field matches subject, location, attendee names, categories, and Actor. Filters combine and apply to every view.
- **Time zones:** `+` above the hour labels adds up to three extra time zone columns that show the same moments in another zone; event positions and times stay local.
- **Detail:** hovering an event shows a tooltip with its main details; selecting it opens a read-only side panel with attendees and description (it says when either is shortened), and **Open in Outlook** shows the event in Outlook. A right click offers **Open in Outlook** and, for an event with an Actor, **Open <Actor> chat** and **Ask <Actor> - Prepare meeting**; the last one sends that Actor one message naming the event (subject, time, location, attendee names) and asking it to prepare the meeting, and the result shows as a short message in the tab. `Escape` closes a menu or popover first, then the side panel.
- **Data:** the view reads the same cache as the calendar tool (up to 60 seconds old); Refresh reads again. A provider that fails is reported in the view without hiding the others; when every provider fails, the view shows the error with a `Retry` button. Nothing in the view creates, changes, moves, answers, or deletes an event.

## Default Actor and mail sorting findings

Jarvis PIM provides a default Actor for mail triage. After the first scan of the ACTORS view and whenever you change `jarvis.pim.defaultActor` (default `Jarvis`), PIM creates an Actor of that name in your Actors folder (`jarvis.actors.folder`) if none exists; an existing Actor is never changed, and a file you or the Actor edited is never overwritten. The new Actor gets an `actor.yaml`, a `context.md` with a bundled triage workflow (initial setup, how it works with `jarvis_pim_mail` and `jarvis_listActors`, and a prompt for a triage subagent), and `memory/routing-rules.md` with the headings `General`, `Special Rules`, and `Misrouted Mail`. Creating it opens no chat, starts nothing, and registers no job; the Actor sets up its own heartbeat when you first talk to it. An empty setting switches this off, and a name that is not a valid Actor name creates nothing and logs one warning.

A mail provider can also report findings of its background mail sorting to this Actor: mail claimed by two or more Actors (conflict) and mail assigned to a name that no Actor has (orphan). PIM sends the default Actor one message per report with at most 50 findings, each as the mail reference and the Actor names only (no subject, sender, or text), and states that the list is data to review with you. Nothing is deleted, moved, or relabeled because of a finding. With **Jarvis PIM Outlook COM**, the check reads only, runs at most once per completed sorting pass, and does not repeat an unchanged set of findings. If the default Actor does not exist or the setting is empty, nothing is sent.

## Configuration

Jarvis PIM (`enthali.jarvis-pim`) has one setting; provider settings belong to each provider extension.

| Setting | Default | Description |
|---------|---------|-------------|
| `jarvis.pim.defaultActor` | `Jarvis` | Name of the default Actor that triages unassigned mail and receives mail sorting findings. Created when missing; empty switches it off. |

For **Jarvis PIM Outlook COM** (`enthali.jarvis-pim-outlook-com`), settings are listed in **Settings** under **Jarvis PIM Outlook COM** and start with `jarvis.outlook`:

| Setting | Default | Description |
|---------|---------|-------------|
| `jarvis.outlook.enabled` | `false` | Enable Outlook COM integration (Windows with Outlook Classic), including the flag and mail icons on Actors. When disabled, no Outlook COM calls are made. |
| `jarvis.outlook.categories.enabled` | `false` | Enable the Outlook Categories integration (category provider and Categories view). Effective only when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.tasks.enabled` | `true` | Enable the Outlook Tasks integration. Effective only when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.scope.useFolders` | `true` | Recognise the mail of an Actor by the mail folder with the Actor's name directly under the Inbox. At least one of `useFolders` and `useCategories` must be on; if both are off, folders are used. Effective only when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.scope.useCategories` | `false` | Recognise the mail of an Actor by the Outlook category `* <Actor name>` on mail anywhere below the Inbox, and sort existing mail in the background. Jarvis creates and changes only these categories (older `Jarvis: <Actor name>` categories are left untouched); when both settings are on, the category wins over the folder. Turning it off removes nothing. Effective only when `jarvis.outlook.enabled` is `true`. |
