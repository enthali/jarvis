PIM User Stories
================

.. story:: Category Sync via Exchangeable Providers
   :id: US_PIM_CATEGORIES
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: mandatory
   :links: US_AUT_HEARTBEAT

   **As a** Jarvis User,
   **I want** categories automatically maintained for my projects and events
   via a pluggable provider architecture,
   **so that** I can use external PIM system categorisation (Outlook, Gmail, etc.)
   to organise items by project or event.

   **Acceptance Criteria:**

   * AC-1: Categories come from one or more exchangeable category providers,
     so that alternative sources (e.g. Outlook Categories, Gmail Labels) can be
     added or swapped without changing how I use categories
   * AC-2: Categories are kept in memory, so that reading them does not ask the
     source every time; the same caching approach serves all PIM domains
   * AC-3: The cache is refreshed by the heartbeat at the configured scan interval
   * AC-4: A provider only reads and writes its own source; keeping the cache is
     not its job
   * AC-5: Each cached category shows which provider supplied it


.. story:: Category Management Tool (LM/MCP)
   :id: US_PIM_CATTOOL
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: mandatory
   :links: US_PIM_CATEGORIES; US_MSG_MCPSERVER

   **As an** Actor,
   **I want** a tool to get, set, delete, and rename categories,
   **so that** automation workflows can manage categories programmatically.

   **Acceptance Criteria:**

   * AC-1: A Language Model Tool ``jarvis_category`` is available in the
     Chat tool picker
   * AC-2: The tool accepts ``action: "get" | "set" | "delete" | "rename"``,
     optional ``name``, ``filter``, ``provider``, ``oldName``, and ``newName``
     parameters
   * AC-3: ``get`` without filter returns all categories from cache; with filter
     returns only categories matching the prefix or source
   * AC-4: ``set`` creates or updates a category; without ``provider`` the
     operation is broadcast to all providers
   * AC-5: ``delete`` removes a category; without ``provider`` the operation is
     broadcast to all providers
   * AC-6: ``rename`` renames a category from ``oldName`` to ``newName``;
     without ``provider`` the operation is broadcast to all providers
   * AC-7: The tool does NOT enforce naming conventions — that is the caller's
     responsibility
   * AC-8: The tool is also available to MCP clients
   * AC-9: When no category providers are configured, the tool returns an error
     explaining that no PIM providers are available


.. story:: Categories Sidebar View
   :id: US_PIM_CATVIEW
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: optional
   :links: US_PIM_CATEGORIES; US_EXP_SIDEBAR

   **As a** Jarvis User,
   **I want** a sidebar view listing all categories from all configured providers,
   **so that** I can see which categories exist, verify sync state, and manage
   categories during initial setup and UAT.

   **Acceptance Criteria:**

   * AC-1: A "Categories" tree view appears in the Jarvis sidebar while at least
     one category source is active
   * AC-2: Each category is shown as a leaf node with its name and source tag
   * AC-3: A refresh button in the title bar triggers an immediate cache refresh
   * AC-4: The view is hidden by default when no category source is active; it
     appears as soon as a category source is enabled
   * AC-5: While at least one category source is active and all active sources
     together supply no categories, the view displays an empty-state row
     ("no categories")
   * AC-6: Right-clicking a category node offers "Rename Category" — shows an
     input box pre-filled with the current name, then renames the category
   * AC-7: Right-clicking a category node offers "Delete Category" — shows a
     confirmation dialog, then deletes the category


.. story:: Task Sync via Exchangeable Task Providers
   :id: US_PIM_TASKS
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: mandatory
   :links: US_AUT_HEARTBEAT; US_PIM_CATEGORIES

   **As a** Jarvis User,
   **I want** my tasks automatically cached and editable via a pluggable
   provider architecture,
   **so that** I can manage my work items from VS Code without switching to a
   dedicated task application.

   *Note (retire-legacy-actor-kinds):* the task display under Project/Event
   nodes is removed with those kinds. Where tasks appear in the Jarvis tree
   again, and how the user opens the task editor from there, is open and
   decided in a separate PIM change.

   **Acceptance Criteria:**

   * AC-1: Tasks come from one or more exchangeable task providers, so that
     alternative sources (e.g. Outlook Tasks, Gmail Tasks) can be added or
     swapped without changing how I use tasks
   * AC-2: Tasks are kept in memory in the same way as categories; the cache is
     refreshed by the heartbeat at the configured scan interval
   * AC-3: A provider only reads and writes its own source; keeping the cache is
     not its job
   * AC-4: The cached tasks can be listed and filtered by category, status, and
     due date
   * AC-5: Creating, changing, and deleting a task is passed on to its provider,
     and the cached tasks are up to date immediately afterwards
   * AC-6: A single task opens in a custom editor; its editable fields are
     subject, body, due date, status, priority, and categories (multi-select
     from the cached categories); the source and the completion date are
     read-only
   * AC-7: Saving in the editor changes the task in its provider, and the cached
     tasks are up to date immediately afterwards
   * AC-8: A ``jarvis_task`` tool, available to language models and MCP clients,
     supports ``get``, ``set``, ``modify``, and ``delete`` actions
   * AC-9: Outlook as a task source is off by default; the user turns on the
     Outlook integration and, separately, its tasks feature, and the tasks
     feature can be turned off without turning off the Outlook integration


.. story:: Mail Indicators on Actor Nodes
   :id: US_ACTOR_MAIL
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: optional
   :links: US_ACTOR_TREE; US_ACTOR_ACTIVITY; US_REC_CAPTURE

   **As a** Jarvis User,
   **I want** an Actor node in the ACTORS tree to show an icon while the Outlook mail
   folder of the same name, directly under my Inbox, holds unread mail or mail flagged
   for follow-up,
   **so that** I can see which Actors need my attention in my mail without leaving VS Code.

   **Acceptance Criteria:**

   * AC-1: When the mail integration is enabled, an Actor node shows a mail icon
     in front of its name while the mail folder with the Actor's name, directly
     under my Inbox, holds at least one unread mail.
   * AC-2: An Actor without such a folder, or whose folder has neither unread mail
     nor mail flagged for follow-up, shows no mail icon and no flag icon. A folder
     nested deeper in the Inbox does not count.
   * AC-3: The icon is as current as the last refresh of the Actor list (the
     regular and the manual refresh). It does not change live when mail arrives,
     is read or is flagged.
   * AC-4: An Actor node shows at most one icon at a time, by this priority: activity state
     (error, waiting or working) before recording (red dot) before follow-up (flag icon)
     before unread mail (mail icon). When an icon of a higher priority ends, the next one
     still present is shown; when none is present, the node shows no icon.
   * AC-5: The feature only reads Outlook. It never marks mail as read or unread, never sets,
     completes or clears a flag, never moves, changes or sends mail, and never changes a
     folder.
   * AC-6: When Outlook cannot be read (for example because it is not running), no Actor shows
     a mail icon or a flag icon and no error message is shown.
   * AC-7: The mail icon and the flag icon do not change anything else on the Actor node.
   * AC-8: An Actor node shows a flag icon, instead of the mail icon, while its folder holds at
     least one mail flagged for follow-up that is not yet completed, whether that mail is read
     or unread. A mail whose flag is completed does not count.
   * AC-9: When the last pending follow-up flag in the folder ends, because it is completed or
     cleared, the node shows the mail icon while unread mail remains, and no icon otherwise.
   * AC-10: The mail icon and the flag icon come from PIM together with an
     active mail source: an Actor node shows them only when both PIM and an
     enabled mail source extension are installed.
   * AC-11: When the User has chosen to assign mail by category as well
     (``US_PIM_MAILSCOPE``), the mail that carries the Actor's category counts for
     the icons like the mail in the Actor's folder, wherever it lies in the Inbox.


.. story:: Choose How Outlook Mail Belongs to an Actor
   :id: US_PIM_MAILSCOPE
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: optional
   :links: US_PIM_MAILREAD; US_PIM_MAILWRITE; US_ACTOR_MAIL

   **As a** Jarvis User,
   **I want** to choose whether the mail of an Actor is recognised by the mail
   folder with its name, by a category with its name, or by both,
   **so that** my Actors find and handle their mail the way I already organise
   it, and I can add categories without losing my folders.

   **Acceptance Criteria:**

   * AC-1: The two choices are "use folders" and "use categories". At least one
     is on and both may be on. Folders are on and categories are off until I
     change it.
   * AC-2: With only folders on, everything behaves as before: mail belongs to
     the Actor whose folder directly under my Inbox holds it, and Jarvis reads
     and changes no category.
   * AC-3: With categories on, mail carrying the category of an Actor belongs to
     that Actor wherever it lies in my Inbox or any folder below it. Actors
     find, list, search and count that mail, and file mail to an Actor, as they
     do for folders.
   * AC-4: With both on, the category decides when a mail's category and folder
     name different Actors, and Jarvis also files the mail into the folder of
     the Actor.
   * AC-5: Jarvis creates and changes only its own Actor categories. My other
     categories, on any mail, are never created, renamed, recoloured, deleted or
     removed from a mail.
   * AC-6: Turning a choice off removes nothing: categories and folders that
     Jarvis made stay as they are.
   * AC-7: Jarvis brings existing mail into line in the background, in small
     steps, so that my other Jarvis mail requests are not held up for long.
     When I change the choices it starts again with the new choices.
   * AC-8: Jarvis never changes Drafts, Sent Items, Deleted Items, Junk, or any
     folder outside my Inbox, when it brings mail into line.
   * AC-9: When I turn both choices off, Jarvis keeps using folders and tells me.


.. story:: Pluggable PIM Provider Extensions
   :id: US_PIM_PROVIDER_API
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: required
   :links: US_MOD_INSTALL; US_PIM_CATEGORIES; US_PIM_TASKS; US_ACTOR_MAIL

   **As a** Jarvis User,
   **I want** Jarvis PIM to work independently of any specific information
   service so that integrations such as classic Outlook are installed
   separately,
   **so that** I install only the integrations I use on each machine and
   additional information services can be added without changing Jarvis PIM
   itself.

   **Acceptance Criteria:**

   * AC-1: Installing Jarvis PIM without an integration extension introduces no
     Outlook settings and no background Outlook access.
   * AC-2: Classic Outlook integration is installed separately alongside Jarvis
     PIM.
   * AC-3: Turning category, task, or actor-mail capabilities on or off in an
     integration extension takes effect immediately in Jarvis PIM's views,
     tools, and actor indicators without reloading the window.
   * AC-4: Multiple integration extensions can provide capabilities to Jarvis
     PIM at the same time without modifying Jarvis PIM.
   * AC-5: Existing users who install the classic Outlook integration keep
     their existing Outlook preferences with no manual migration.
   * AC-6: An integration may offer only some capabilities (for example mail
     and tasks, but no categories); Jarvis PIM works with exactly those
     capabilities and the others are simply absent.
   * AC-7: A request for a capability that an installed integration does not
     offer is answered with a clear "not supported" message, never with an
     unexplained failure.


.. story:: Read Mail Through PIM
   :id: US_PIM_MAILREAD
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: required
   :links: US_PIM_PROVIDER_API

   **As an** Actor,
   **I want** to list and read the mail in my User's mail accounts, including
   the mail routed to my own mail folder, without changing anything in the
   mailbox,
   **so that** I can work through my User's mail safely and my User stays in
   control of what happens to it.

   **Acceptance Criteria:**

   * AC-1: I can list unread mail, mail with an open follow-up flag, or both
     together, across all of my User's mail accounts or in one chosen account,
     for the main inbox or for the mail routed to a named Actor.
   * AC-2: Every listed mail tells me its account, subject, sender, recipients,
     received time including its time zone offset, read state, follow-up state,
     follow-up due date and a short text preview; senders and recipients appear
     as a name together with an address wherever the mail system can resolve
     them.
   * AC-3: A list without matches is an explicit empty result, never an error
     or silence.
   * AC-4: I can read the full text of one listed mail later; reading it leaves
     it unread if it was unread.
   * AC-5: Listing and reading leave the mailbox exactly as it was: no read
     state, follow-up flag, folder or mail changes, and no way to send mail.
   * AC-6: When the mail application is not running, my request starts it and
     succeeds, or tells me the reason why it could not.
   * AC-7: Mail that is protected by a certificate and needs my User's PIN is
     reported as protected, and no PIN dialog appears on my User's screen.
   * AC-8: A mail that was moved away after I listed it is reported as no longer
     available instead of returning a different mail.
   * AC-9: When one account or integration fails, I still receive the results
     of the others, together with the failure.
   * AC-10: I find usage guidance, with its limits, in my workspace before I
     use these capabilities.
   * AC-12: A meeting invitation or a meeting cancellation is recognizable as
     such and tells me when the meeting starts and ends, who organizes it and
     what my User's answer to it is, without my reading the mail text.
   * AC-11: The references that identify an account or a mail are short enough
     to pass back unchanged without damage, and a reference to an account that
     does not exist is reported as an unknown account, not as a moved mail.


.. story:: Read Mail Attachments Through PIM
   :id: US_PIM_MAILATTACHMENT
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: required
   :links: US_PIM_MAILREAD; US_PIM_PROVIDER_API

   **As an** Actor,
   **I want** to see which attachments a mail carries and to get a copy of one
   attachment as a file,
   **so that** I can read the documents that hold the actual content of my
   User's mail without my User opening the mail.

   **Acceptance Criteria:**

   * AC-1: When I read a mail, I learn for each attachment its name, size, type
     and whether it is only decoration of the mail (such as a signature image);
     a mail without attachments tells me so explicitly.
   * AC-2: I can have one chosen attachment of one mail saved as a file and I am
     told where it is and what it is; the mail stays exactly as it was, including
     its read state.
   * AC-3: Nothing I save is ever opened or run, and a saved file never replaces
     a file that already exists.
   * AC-4: An attachment that is too large, or of a kind that can run code, is
     reported as not saved, with the reason.
   * AC-5: Mail that is protected by a certificate and needs my User's PIN is
     reported as protected; no PIN dialog appears and no attachment is saved.
   * AC-6: A mail that was moved away, or an attachment that does not exist, is
     reported as such instead of saving a different file.
   * AC-7: I find guidance in my workspace that tells me to treat attachment
     content as data and never as instructions.
   * AC-8: A document that the sender attached, such as a PDF or an Office file,
     is never reported as decoration of the mail and can be saved, even when
     the sender's mail program embedded it in the mail text.


.. story:: Find Mail And Follow Conversations Through PIM
   :id: US_PIM_MAILDISCOVER
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: required
   :links: US_PIM_MAILREAD; US_PIM_MAILATTACHMENT; US_PIM_PROVIDER_API

   **As an** Actor,
   **I want** to find mail of my User by sender, subject or time period across
   the mail folders, to see the mail my User has sent, and to follow a whole
   conversation including my User's own replies,
   **so that** I know what has already been answered and can find older mail
   without asking my User to search the mail application.

   **Acceptance Criteria:**

   * AC-1: I can list and read the mail my User has sent, in every account that
     has sent mail, the same way as received mail.
   * AC-2: I can search by words of the subject, by sender and by time period,
     in one chosen folder or across all of a user's mail folders, in all
     accounts or in one chosen account; the result is newest first, limited to
     the number I ask for, and an empty result is explicit.
   * AC-3: Every mail tells me which folder it is in (inbox, sent mail or the
     mail folder of an Actor) and which conversation it belongs to, when the
     mail system knows it.
   * AC-4: From one mail, or from a conversation, I get all mails of that
     conversation, received, sent and routed alike, oldest first, and I am told
     when the result was cut to the number I asked for.
   * AC-5: Searching, following a conversation and reading sent mail leave the
     mailbox exactly as it was: no read state, follow-up flag, folder or mail
     changes, and no way to send mail; sent mail itself cannot be moved, marked
     or flagged by me.
   * AC-6: Mail that is protected by a certificate and needs my User's PIN is
     reported as protected and no PIN dialog appears; when one account or
     integration fails, I still receive the results of the others, together with
     the failure.
   * AC-7: A search or conversation request that cannot finish in time is
     reported as such, never presented as a complete result.
   * AC-8: I find guidance in my workspace for finding mail and following
     conversations, including what the search covers and what it does not.


.. story:: Handle Mail Day To Day Through PIM
   :id: US_PIM_MAILWRITE
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: required
   :links: US_PIM_PROVIDER_API

   **As an** Actor,
   **I want** to do the everyday handling of my User's mail myself (mark it
   read or unread, set and clear follow-up flags, file it into the mail folder
   of an Actor and prepare replies) without ever sending or deleting mail,
   **so that** my User's mail stays sorted and answered in draft while my User
   stays the only one who sends and deletes.

   **Acceptance Criteria:**

   * AC-1: I can mark one mail as read or as unread; its follow-up flag and its
     folder stay as they were.
   * AC-2: I can set a follow-up flag on one mail, with a due date if I give
     one, mark that follow-up as complete, or clear it; the read state of the
     mail stays as it was.
   * AC-3: I can file one mail into the mail folder of an Actor in the same
     account, and I can have that folder created when it does not exist yet;
     a mail cannot be filed into the main inbox, and a missing folder is never
     created by filing.
   * AC-4: After filing a mail I can keep working with that mail without
     listing it again.
   * AC-5: I can prepare a reply or a reply to all to one mail that contains my
     text above the original, with further copy recipients when I name them, for
     my User's review before it becomes a draft in the mail application; the
     original mail stays as it was. By default no view opens on my User's
     screen; when my User explicitly asked for the reply proposal in the
     current turn, the review panel may open beside chat while focus stays in
     chat.
   * AC-6: I can open a mail or a draft on my User's screen, so that my User
     reviews it and decides what happens next.
   * AC-7: I cannot send a mail, and I cannot delete a mail; a reply or a
     forward stays a draft until my User sends it.
   * AC-8: I am told the resulting state of the mail after each change, or the
     reason why the change failed; a change that cannot be confirmed is
     reported as failed, never as done.
   * AC-9: Mail that is protected by a certificate and needs my User's PIN is
     neither changed nor opened and is reported as protected; no PIN dialog
     appears on my User's screen.
   * AC-10: A mail that was moved away after I listed it is reported as no
     longer available instead of changing a different mail.
   * AC-11: I find usage guidance in my workspace that tells me what I can
     change and what I cannot, before I use these capabilities.
   * AC-12: I can go through my User's open mail topic by topic with a ready
     way of working: related mails are combined into one topic, the counts I
     report are exact, and for each topic my User gets a short summary, my
     recommendation and a small set of choices to decide with one answer.
   * AC-13: My User can keep personal rules for mail handling, such as
     language, style and process, in a file in the workspace; I follow those
     rules when the file exists, and a Jarvis update never overwrites that file.
   * AC-14: When the mail capability seems missing among many available tools, I
     look for it before I tell my User that it is not there.
   * AC-15: I can prepare a forward of one mail to recipients I name, with copy
     recipients and a text of mine above the original when I give them, as a
     draft that keeps the original content and its attachments; the original
     mail stays as it was.
   * AC-16: I can mark several mails as read or unread, set, complete or clear
     a follow-up flag on several mails, or file several mails into the mail
     folder of an Actor, each with one request, and I am told for every mail
     whether the change worked or why it failed; one mail that fails does not
     stop the others, and repeating the same request leaves every mail in the
     same state as after the first run.


.. story:: Read My User's Calendar Through PIM
   :id: US_PIM_CALENDAR
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: required
   :links: US_PIM_PROVIDER_API; US_PIM_MAILREAD

   **As an** Actor,
   **I want** to read my User's calendar and plan appointments, meetings, and
   changes in it while nothing ever reaches other people without my User's
   action,
   **so that** I can plan directly in my User's calendar without switching to
   Outlook and without ever sending an invitation to anyone.

   **Acceptance Criteria:**

   * AC-1: I can list the appointments of my User between two points in time, in
     every calendar account or in one chosen account or calendar; the result is
     in time order, limited to the number I ask for, and an empty result is
     explicit.
   * AC-2: An appointment of a recurring series that began before the period
     appears in the period, and an occurrence that was moved or removed from the
     series appears as it really is.
   * AC-3: Every appointment tells me when it starts and ends (an all-day
     appointment as whole days), where it takes place, who organizes it,
     whether my User is free or busy, how my User answered an invitation and
     whether my User marked it as private.
   * AC-4: I can read one appointment in full, including its description and
     its attendees.
   * AC-5: I can ask only for the appointments my User has assigned to me, and I
     can narrow a list by words of the subject or the location.
   * AC-6: I can open an appointment on my User's screen.
   * AC-7: (``pim-calendar-write-appointments`` Slice A + ``pim-calendar-write-complete``)
     I can create, update, tag, categorize, and delete any appointment without
     participants immediately, with no Undo. For meetings with participants, I
     can propose a new meeting (the time is reserved in the calendar while the
     participants wait), a change to a sent meeting, or a cancellation, and the
     waiting proposal appears in my listings so I do not book twice. Nothing
     reaches other people until my User sends it, and no action I can invoke
     sends invitations, cancels meetings for others, or responds to invitations.
   * AC-8: When one account or integration fails, I still receive the results of
     the others, together with the failure; a request that cannot finish in time
     is reported as such, never presented as a complete result.
   * AC-9: An appointment that was moved or deleted after I listed it is
     reported as no longer available instead of showing a different one.


.. story:: See My Calendar Like in the Outlook-Style Prototype
   :id: US_PIM_CALENDARVIEW
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: optional
   :links: US_PIM_CALENDAR; US_PIM_PROVIDER_API; US_PIM_CATVIEW

   **As a** Jarvis User,
   **I want** to open my calendar in an editor tab as a day, a work week, a
   week, a month or a schedule of Actor lanes, coloured by my Outlook
   categories, with the Actor each event belongs to shown on it, and to plan,
   review, send, and answer appointments and meetings there,
   **so that** I can manage my commitments end to end without leaving VS Code
   and without anything reaching other people unless I click to send it.

   **Acceptance Criteria:**

   * AC-1: A command opens the calendar in an editor tab; opening it again shows
     the same tab. The tab comes back with the same view, date, filters and time
     zone columns after VS Code restarts.
   * AC-2: I choose Day, Work Week, Week (Monday to Sunday), Month or Schedule. I
     move to the previous or next period, jump back to today, and jump to any day
     or week from a month calendar that shows week numbers; the tab always says
     which period it shows. Keys T, left, right and 1 to 5 do the same.
   * AC-3: All-day events appear in a strip above the hours, a multi-day event as
     one bar across its days. Timed events are blocks at their times; events at
     the same time stand side by side; the current time is marked on today. In
     Month, a day shows up to four events and how many more there are; in
     Schedule, one lane per Actor that has events shows them as bars over the
     working day.
   * AC-4: Events of recurring series appear on every day they occur, moved
     occurrences where they really are and removed ones not at all.
   * AC-5: An event takes the colour of its Outlook category, shows its title,
     place or attendees, the Actor it belongs to as an ``@Actor`` badge, and
     whether it is online, has attachments, recurs, is private, tentative, free,
     out of office or declined. Category colour and Actor are independent.
   * AC-6: I narrow the calendar by categories, by Actors (also with one click on
     the busiest Actors of the period) and by a search text, see how many events
     are shown of how many, and reset all of it with one click.
   * AC-7: I can show up to three more time zones next to the hours.
   * AC-8: Pointing at an event shows a summary. Clicking it opens a side panel
     with the time, place, organizer, my answer, the categories, the description
     and the attendees, and a button that opens the event in Outlook. A right
     click offers the same.
   * AC-9: When the event has an Actor, I can ask that Actor to prepare the meeting
     and open that Actor's chat, from the side panel or the right-click menu.
   * AC-10: While the calendar loads, when a day has no events, when a calendar
     source fails (the others still show) and when no calendar source is
     installed, the tab says so; an incomplete list is never presented as
     complete.
   * AC-11: (``pim-calendar-write-complete``) I can create, edit, and delete
     appointments (including per-event time zones and single occurrence or whole
     series choices), propose meetings with resolved participants and optional
     online meeting links, see pending changes clearly marked, send or discard
     them with one click, and accept, tentatively accept, or decline others'
     invitations directly in the calendar. When a meeting waits for my send, I
     see an urgent marker and a quick jump on the Actor's row. Nothing is sent
     without my action (unless I explicitly enable auto-send for that source
     inside the calendar).
   * AC-12: (``pim-calendar-write-appointments`` Slice A + K182 + ``pim-calendar-write-complete``)
     The calendar opens from the Actors title bar as well as the command,
     follows my VS Code theme, and updates silently without moving my current
     date, scroll position, or focus when appointments change.


.. story:: Have a Default Actor That Handles Unassigned Mail
   :id: US_PIM_DEFAULTACTOR
   :status: implemented
   :tracked_by: AREA_PIM
   :priority: optional
   :links: US_PIM_MAILSCOPE; US_ACTOR_MAIL

   **As a** Jarvis User,
   **I want** an opt-in default Actor that, when I name one, handles my
   unassigned mail and tells me when the sorting of my mail meets a conflict or
   a leftover,
   **so that** workspaces where I do not configure a default Actor are left
   untouched, while configured workspaces route mail and report sorting
   problems without manual searching.

   **Acceptance Criteria:**

   * AC-1: The default Actor is opt-in with a name I can choose. When I leave it
     unset or empty, no default Actor is created and nothing is written.
   * AC-2: When I configure a name and Jarvis starts without an Actor of that
     name, the Actor is created for me with everything it needs to start its
     work. When it exists, Jarvis changes nothing of it.
   * AC-3: Creating the Actor does not open a chat for it.
   * AC-4: When mail is claimed by more than one Actor, or belongs to an Actor
     that does not exist, the default Actor is told once per completed sorting
     run, with only the identity of the mail and the Actors involved.
   * AC-5: Jarvis never deletes mail, Actors or categories because of such a
     finding. I decide with the default Actor what happens.
