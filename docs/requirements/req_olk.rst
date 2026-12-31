Outlook Requirements
====================

.. req:: Outlook Category Provider (COM Bridge)
   :id: REQ_OLK_COMBRIDGE
   :status: implemented
   :priority: mandatory
   :implements: US_PIM_CATEGORIES
   :links: REQ_PIM_PROVIDER; REQ_OLK_WORKER

   **Description:**
   The extension SHALL provide an ``OutlookCategoryProvider`` that reads and
   writes Outlook categories via COM automation on Windows through the shared
   persistent PowerShell ``ComWorker`` (``REQ_OLK_WORKER``).

   **Acceptance Criteria:**

   * AC-1: The provider SHALL implement the ``categories`` facet of the Outlook
     provider registration (provider ``id: "outlook"``, the source tag of its
     categories)
   * AC-2: COM calls SHALL be executed through the shared persistent
     ``ComWorker`` (``REQ_OLK_WORKER``) instead of one-shot
     ``child_process.execFile('powershell')`` calls with a 10 s timeout — no
     native Node.js COM binding; every input value SHALL be passed as JSON in
     ``$in``, never concatenated into script text
   * AC-3: The provider SHALL be stateless — it only performs COM calls and
     does not cache results
   * AC-4: The provider SHALL only function on Windows with Outlook Classic
     installed; on other platforms, calls SHALL return empty results or reject
     gracefully
   * AC-5: A colour heuristic SHALL assign category colours: names containing
     "project" (case-insensitive) → ``olCategoryColorBlue`` (8), names
     containing "event" (case-insensitive) → ``olCategoryColorPink`` (10),
     otherwise ``olCategoryColorNone`` (0)
   * AC-6: ``renameCategory`` SHALL delete the old category and create a new
     one with the new name, preserving the original colour value
   * AC-7: ``getCategories`` SHALL populate the ``id`` field of each
     ``Category`` with the Outlook ``CategoryID`` from the COM object


.. req:: Outlook Master Toggle
   :id: REQ_OLK_ENABLE
   :status: implemented
   :priority: mandatory
   :implements: US_PIM_CATEGORIES; US_PIM_TASKS; US_PIM_PROVIDER_API
   :links: REQ_PIM_API; REQ_CFG_GROUPS; REQ_ACTOR_MAIL

   **Description:**
   The ``enthali.jarvis-pim-outlook-com`` extension SHALL provide a boolean
   setting ``jarvis.outlook.enabled`` in its ``"Connection"`` settings group
   (under the ``"Jarvis PIM Outlook COM"`` extension entry) that controls
   whether the Outlook COM provider, with its mail, task, and category
   facets, is registered with ``JarvisPimApi`` (``REQ_PIM_API``).

   **Acceptance Criteria:**

   * AC-1: ``jarvis.outlook.enabled`` SHALL be a boolean setting with default
     ``false``, declared in ``packages/pim-outlook-com/package.json`` under
     the ``"Connection"`` settings group, with a description stating that it
     enables Outlook Classic COM integration and also enables Actor mail
     indicators
   * AC-2: When ``false``, no COM calls SHALL be made, no Outlook providers
     SHALL be registered with ``JarvisPimApi``, and no Outlook Actor mail
     indicator SHALL be read or shown
   * AC-3: Changing ``jarvis.outlook.enabled`` SHALL take effect immediately
     without requiring a window reload by dynamically registering or disposing
     the Outlook providers through ``JarvisPimApi`` (``REQ_PIM_API`` AC-2)
   * AC-4: The extension ``displayName``, its settings entry, and its output
     channel SHALL be ``Jarvis PIM Outlook COM``


.. req:: Outlook COM Mail Attachments
   :id: REQ_OLK_MAILATTACHMENT
   :status: implemented
   :priority: required
   :implements: US_PIM_MAILATTACHMENT
   :links: REQ_PIM_MAILATTACHMENT; REQ_OLK_MAILREAD; REQ_OLK_ENABLE

   **Description:**
   The ``mail`` facet of the Outlook COM provider SHALL implement
   ``REQ_PIM_MAILATTACHMENT`` against classic Outlook through the same COM
   automation as ``REQ_OLK_MAILREAD``. ``saveAttachment`` is offered together
   with the facet whenever ``jarvis.outlook.enabled`` is ``true``; there is no
   separate switch.

   **Acceptance Criteria:**

   * AC-1: The attachment ``id`` SHALL be the 1-based position of the attachment
     in the mail's attachment collection as a string. ``fileName`` and ``size``
     SHALL come from the attachment properties, ``contentType`` from its MIME type
     where it has one and otherwise from the file extension, and ``isInline``
     SHALL be ``true`` only when the attachment is an image (by MIME type, else
     by extension) that is hidden or carries a Content-ID; any other attachment,
     such as a PDF or an Office document, SHALL have ``isInline`` ``false``
     (``REQ_PIM_MAILATTACHMENT`` AC-9). Reading the metadata SHALL NOT save,
     open or load the attachment.
   * AC-2: ``saveAttachment`` SHALL resolve and pre-check the mail as in
     ``REQ_OLK_MAILWRITE`` AC-1 (S/MIME: ``needsUserInteraction`` without opening
     the item), open a fresh item, save the one attachment to the target path
     with the attachment's own save call, and close the item discarding changes.
   * AC-3: The provider SHALL record ``UnRead`` before opening the item and
     restore it when it changed, and SHALL write no property of the mail.
   * AC-4: An attachment that is not a file (reference or link) SHALL fail with
     ``unsupported``; embedded mail items SHALL be saved as a mail file.
   * AC-5: Every input value, including the target path and the attachment id,
     SHALL reach the PowerShell script as data and SHALL NOT be concatenated
     into the script text; the call runs through the worker of
     ``REQ_OLK_WORKER`` with a time limit of 60 seconds.
   * AC-6: The provider SHALL NOT call any method that opens, runs or displays an
     attachment.

.. req:: Outlook COM Mail Discovery
   :id: REQ_OLK_MAILDISCOVER
   :status: implemented
   :priority: required
   :implements: US_PIM_MAILDISCOVER
   :links: REQ_PIM_MAILDISCOVER; REQ_OLK_MAILREAD; REQ_OLK_MAILWRITE; REQ_OLK_ENABLE

   **Description:**
   The ``mail`` facet of the Outlook COM provider SHALL implement
   ``REQ_PIM_MAILDISCOVER`` against classic Outlook through the same COM
   automation as ``REQ_OLK_MAILREAD``. The capabilities ``search`` and ``thread``
   and the scope ``@Sent`` are offered together with the facet whenever
   ``jarvis.outlook.enabled`` is ``true``; there is no separate switch. The
   scope set and the derived ``scope`` of the acceptance criteria below are
   those of the mapping by folder; ``REQ_OLK_SCOPEMODE`` AC-5 and AC-6 widen
   them when the User assigns mail by category.

   **Acceptance Criteria:**

   * AC-1: The scope ``@Sent`` SHALL map to the default Sent Items folder of the
     account, located through the default folder constant and never through a
     localized name; an account without one SHALL not list ``@Sent`` and SHALL
     yield no mail for it. The mail folders of an account that ``search`` and
     ``thread`` cover (the scope set) SHALL be its default Inbox, the direct
     child folders of that Inbox and that Sent Items folder.
   * AC-2: ``received`` of a mail in the Sent Items folder SHALL be its sent
     time and every other mail keep its received time; sorting and the time
     filters ``since`` and ``until`` SHALL use the same time.
   * AC-3: ``conversationId`` SHALL be the conversation identifier of the mail
     as Outlook holds it and SHALL be omitted when it is empty; ``scope`` SHALL
     be derived from the folder of the mail: ``@Inbox``, ``@Sent`` or the name
     of the direct child folder.
   * AC-4: ``search`` SHALL restrict and sort each folder of the scope set in
     Outlook and stop early once ``limit`` matching mails are collected, SHALL
     exclude items outside the ``IPM.Note`` message-class family, and SHALL treat
     every text value as plain text: quote characters and wildcard characters in
     it SHALL match only themselves. It SHALL read the mail text only for the
     ``preview`` of returned mails.
   * AC-5: ``thread`` SHALL read the conversation of the mail with Outlook's
     conversation support, SHALL keep only mails lying in the scope set, SHALL
     report a mail of a conversation without Outlook conversation support as a
     thread of that mail alone, and SHALL NOT open a certificate-protected mail
     (message class ``IPM.Note.SMIME``) that no Outlook window shows (the rule of
     ``REQ_OLK_MAILREAD`` AC-6): the mail is listed with status
     ``needsUserInteraction`` and a ``ref`` given as input is answered with
     ``needsUserInteraction``; a mail that a window shows is read like any other.
   * AC-6: Neither operation SHALL change the unread state or any other state of a
     mail, folder or store, and SHALL contain no call that sends, moves, deletes
     or displays a mail.
   * AC-7: Every input value SHALL reach the PowerShell script as data in an
     environment variable and SHALL NOT be concatenated into the script text
     (``REQ_OLK_MAILREAD`` AC-10); one process per call with a time limit of 60
     seconds, on a non-Windows platform every call SHALL fail with
     ``unavailable``, and with ``background: true`` and no running Outlook with
     ``unavailable``.

.. req:: Outlook Task Provider (COM Bridge)
   :id: REQ_OLK_TASKPROVIDER
   :status: implemented
   :priority: mandatory
   :implements: US_PIM_TASKS
   :links: REQ_PIM_TASKPROVIDER; REQ_OLK_WORKER; REQ_OLK_SCOPEMODE

   **Description:**
   The extension SHALL provide an ``OutlookTaskProvider`` that reads and writes
   Outlook Tasks via COM automation on Windows through the shared persistent
   PowerShell ``ComWorker`` (``REQ_OLK_WORKER``), implementing the ``tasks``
   facet of the single Outlook provider registration.

   **Acceptance Criteria:**

   * AC-1: The provider SHALL implement the ``tasks`` facet with provider
     ``id: "outlook"`` (the source tag of its tasks)
   * AC-2: COM calls SHALL execute through the shared persistent ``ComWorker``
     (``REQ_OLK_WORKER``) instead of one-shot ``child_process.execFile('powershell')``
     calls with a 15 s timeout — no native Node.js COM binding; every input
     value SHALL arrive as JSON in ``$in``, never concatenated into script text
   * AC-3: The provider SHALL be stateless — it only performs COM calls and
     does not cache results
   * AC-4: The provider SHALL only function on Windows with Outlook Classic
     installed; on other platforms, calls SHALL return empty results or reject
     gracefully
   * AC-5: Setting ``isComplete: true`` on a task SHALL delegate to native
     Outlook completion, which sets ``DateCompleted`` automatically; the
     provider SHALL never accept direct writes to ``completedDate``
   * AC-6: The provider SHALL map Outlook task fields to the ``Task`` model:
     ``EntryID`` → ``id``, ``Subject`` → ``subject``, ``DueDate`` → ``dueDate``
     (ISO string or undefined), ``Status`` → ``status`` (mapped enum),
     ``Importance`` → ``priority`` (mapped enum), ``Complete`` → ``isComplete``,
     ``DateCompleted`` → ``completedDate``, ``Body`` → ``body`` (loaded only
     when requested), ``Categories`` → ``categories`` (split on comma/semicolon),
     and ``scope`` from the first category starting with ``CATEGORY_PREFIX``
     (``'* '`` from K153; legacy ``'Jarvis: '`` ignored), plus ``account``
     (short store handle) and ``list`` (``@Default`` for default tasks folder,
     or folder name for custom/shared task folders)
   * AC-7: ``listTaskLists`` SHALL discover each store's default tasks folder
     (``@Default``) and accessible custom/shared task folders (``DefaultItemType
     == 3``), skipping inaccessible folders without failing the whole call;
     ``getTasks`` SHALL ensure store handles are populated before filtering on
     a cold start (no prior ``listTaskLists`` call required), read only
     requested/allowed folders when filtered, count and log skipped item-read
     exceptions instead of swallowing them silently, and ``setTask`` SHALL
     create in the targeted folder when specified. Cloud-only shared Microsoft
     To Do lists are outside classic Outlook COM and are not exposed here.


.. req:: Tasks Feature Sub-Toggle
   :id: REQ_OLK_TASKENABLE
   :status: implemented
   :priority: mandatory
   :implements: US_PIM_TASKS; US_PIM_PROVIDER_API
   :links: REQ_PIM_API; REQ_OLK_ENABLE; REQ_CFG_GROUPS

   **Description:**
   The ``enthali.jarvis-pim-outlook-com`` extension SHALL provide a boolean
   setting ``jarvis.outlook.tasks.enabled`` that controls whether the Outlook
   provider registration offers the ``tasks`` facet, independent of the
   ``categories`` facet.

   **Acceptance Criteria:**

   * AC-1: ``jarvis.outlook.tasks.enabled`` SHALL be a boolean setting with
     default ``true``, declared in ``packages/pim-outlook-com/package.json``
     under the ``"Features"`` settings group
   * AC-2: The Outlook provider registration SHALL offer the ``tasks`` facet
     only when BOTH ``jarvis.outlook.enabled === true`` AND
     ``jarvis.outlook.tasks.enabled === true``
   * AC-3: When either toggle is ``false``, no task COM calls SHALL be made and
     the Outlook provider SHALL offer no ``tasks`` facet
   * AC-4: Changing ``jarvis.outlook.tasks.enabled`` SHALL take effect
     immediately without requiring a window reload by re-registering the
     Outlook provider with the changed facet set through ``JarvisPimApi``


.. req:: Categories Feature Sub-Toggle
   :id: REQ_OLK_CATENABLE
   :status: implemented
   :priority: mandatory
   :implements: US_PIM_CATVIEW; US_PIM_PROVIDER_API
   :links: REQ_PIM_API; REQ_OLK_ENABLE; REQ_CFG_GROUPS

   **Description:**
   The ``enthali.jarvis-pim-outlook-com`` extension SHALL provide a boolean
   setting ``jarvis.outlook.categories.enabled`` that controls whether the
   Outlook provider registration offers the ``categories`` facet (which in turn
   drives ``jarvis.pim.hasCategoryProviders`` and Categories view visibility in
   ``REQ_PIM_CATVIEW``). It replaces the legacy setting
   ``jarvis.pim.showCategories``, which SHALL no longer exist.

   **Acceptance Criteria:**

   * AC-1: ``jarvis.outlook.categories.enabled`` SHALL be a boolean setting with
     default ``false``, declared in ``packages/pim-outlook-com/package.json``
     under the ``"Features"`` settings group
   * AC-2: The Outlook provider registration SHALL offer the ``categories``
     facet only when BOTH ``jarvis.outlook.enabled === true`` AND
     ``jarvis.outlook.categories.enabled === true``
   * AC-3: When either toggle is ``false``, no category COM calls SHALL be made
     and the Outlook provider SHALL offer no ``categories`` facet (so the
     Categories view is not shown unless another category provider is
     registered)
   * AC-4: Changing ``jarvis.outlook.categories.enabled`` SHALL take effect
     immediately without requiring a window reload by re-registering the
     Outlook provider with the changed facet set through ``JarvisPimApi``
   * AC-5: The setting ``jarvis.pim.showCategories`` SHALL NOT be declared in
     any manifest; no automatic migration of a previous value SHALL take place


.. req:: Outlook Mail Read (COM Bridge)
   :id: REQ_OLK_MAILREAD
   :status: implemented
   :priority: required
   :implements: US_PIM_MAILREAD
   :links: REQ_OLK_MAILATTACHMENT; REQ_OLK_MAILDISCOVER; REQ_PIM_MAILPROVIDER; REQ_PIM_MAILTOOL; REQ_OLK_ENABLE; REQ_OLK_WORKER

   **Description:**
   The Outlook COM provider SHALL offer a ``mail`` facet that serves
   ``jarvis_pim_mail`` and the Actor mail indicators from classic Outlook via
   COM automation on Windows using PowerShell, with the provider ``id``
   ``"outlook"``. The facet is offered whenever ``jarvis.outlook.enabled`` is
   ``true``. The scope mapping of the acceptance criteria below is the mapping
   by folder; ``REQ_OLK_SCOPEMODE`` defines the mapping when the User also
   assigns mail by category, and the default stays the mapping by folder.

   **Acceptance Criteria:**

   * AC-1: ``accounts()`` SHALL return one account per Outlook store that has a
     default Inbox, with the store display name as ``displayName``; a store
     without an Inbox SHALL be skipped silently.
   * AC-2: The scope ``@Inbox`` SHALL map to the default Inbox of the account
     and any other scope name to the direct child folder of that Inbox with
     exactly that name; the default Inbox SHALL be located through the default
     folder constant, never through a localized name.
   * AC-3: The durable key of a mail SHALL be its ``PR_INTERNET_MESSAGE_ID``;
     a mail without one SHALL be identified by a handle of its ``EntryID``
     together with the account handle (AC-13). Resolving a Message-ID SHALL search only the Inbox, its
     direct child folders and the sent items folder of the account of the
     ``ItemRef``; a mail that
     is not found there, or whose ``EntryID`` no longer resolves, SHALL fail
     with ``staleRef``.
   * AC-4: A call without ``background: true`` SHALL start Outlook when it is
     not running and continue; a call with ``background: true`` SHALL attach to
     a running Outlook only and fail with ``unavailable`` otherwise.
   * AC-5: ``getMessage`` SHALL leave the unread state of the mail as it was
     before the call, restoring it when reading changed it, and no read
     operation of the facet SHALL change any other state of a mail, folder, or
     store.
   * AC-6: A mail whose message class starts with ``IPM.Note.SMIME`` SHALL be
     recognized before the mail item is opened. While no Outlook window of the
     User shows it, ``listMessages`` reports it with status ``needsUserInteraction``
     and ``getMessage`` fails with ``needsUserInteraction``. Once the User has
     unlocked it, that is, an Outlook window currently shows it, both SHALL read it
     like any other mail. No read operation SHALL trigger a PIN or unlock dialog,
     and a read that fails on a mail believed to be unlocked SHALL end as
     ``needsUserInteraction``. The recognition of the shown mail SHALL NOT depend
     on one identifier alone (AC-16).
   * AC-7: Senders and recipients SHALL be resolved to a display name and an
     SMTP address, including Exchange-internal addresses; timestamps SHALL be
     ISO-8601 with the local offset; a completed follow-up flag SHALL be
     reported as ``complete``, never as ``open``; an empty result SHALL be an
     empty array. A list resolves at most 10 recipients each for ``to`` and
     ``cc`` of a mail and marks a mail where it cut either list; ``getMessage``
     resolves all recipients (resolving an Exchange recipient costs about 2.5 ms,
     and mass mails carry hundreds).
   * AC-8: An item whose message class is not a mail message (``IPM.Note``
     family) or a meeting invitation or cancellation (``IPM.Schedule.Meeting.Request``,
     ``IPM.Schedule.Meeting.Canceled``), such as meeting responses and reports,
     SHALL NOT appear in ``listMessages`` results.
   * AC-9: Queries SHALL sort and stop early, and the body of a mail SHALL be
     read only by ``getMessage``.
   * AC-10: Every input value (scope names, account identifiers, Message-IDs,
     query values) SHALL reach the PowerShell script as data and SHALL NOT be
     concatenated into the script text (``REQ_OLK_WORKER`` AC-2); a Message-ID
     used in a DASL filter SHALL have its single quotes doubled.
   * AC-11: COM calls SHALL be made through the persistent PowerShell worker of
     ``REQ_OLK_WORKER``; a call that exceeds its time limit SHALL fail with
     ``timeout``, and on a non-Windows platform every call SHALL fail with
     ``unavailable``.
   * AC-12: ``getMessage`` SHALL return the attachment metadata of
     ``REQ_OLK_MAILATTACHMENT`` AC-1 without reading attachment content.
   * AC-13: ``accounts()`` and every ``ItemRef`` SHALL carry short handles in
     place of the long ``StoreID`` and ``EntryID``: the account handle is 9
     characters and derived from the ``StoreID`` alone, so it stays the same
     across calls and sessions; a mail without Message-ID gets a fallback
     handle of at most 14 characters that the provider resolves to the
     ``EntryID`` itself. The provider SHALL accept the long identifiers it
     issued before, unchanged.
   * AC-14: A ``ref`` whose account matches no Outlook store SHALL fail with
     ``notFound``; a ``ref`` of a known account whose mail no longer resolves,
     including a fallback handle the provider no longer knows, SHALL fail with
     ``staleRef``.
   * AC-15: A meeting invitation or cancellation SHALL carry
     ``meeting.kind`` from its message class in lists and, in ``getMessage``,
     ``start``, ``end``, ``organizer`` and ``responseStatus`` of its associated
     appointment, read without adding the meeting to the calendar and without
     changing the unread state (``REQ_PIM_MAILPROVIDER`` AC-11); an appointment
     that Outlook does not return gives ``null`` fields.
   * AC-16: A certificate-protected mail that an Outlook window shows SHALL be
     recognized as unlocked when its ``EntryID`` or its ``PR_INTERNET_MESSAGE_ID``
     equals that of the item in that window, so that a mail the User has unlocked by ``reveal`` with
     ``unlock`` and the PIN reads in ``getMessage``, ``searchMessages`` and
     ``listMessages`` instead of staying ``needsUserInteraction``. A mail that no
     window shows, and a mail with neither identifier, SHALL stay locked
     (``needsUserInteraction``).


.. req:: Outlook COM Persistent Worker
   :id: REQ_OLK_WORKER
   :status: implemented
   :priority: required
   :implements: US_PIM_MAILREAD
   :links: REQ_OLK_MAILREAD; REQ_OLK_ENABLE; REQ_ACTOR_MAIL

   **Description:**
   The Outlook COM provider SHALL serve every ``mail`` facet call (read, write
   and attachments, ``REQ_OLK_MAILREAD``, ``REQ_OLK_MAILWRITE``,
   ``REQ_OLK_MAILATTACHMENT``), every ``calendar`` facet call
   (``REQ_OLK_CALENDAR``) and the Actor mail status read
   (``REQ_ACTOR_MAIL``) through one long-lived, restartable PowerShell worker
   instead of one PowerShell process per call, so that repeated calls avoid the
   start-up cost of PowerShell and of the Outlook COM session. The change is
   internal to ``packages/pim-outlook-com``: operations, results, error codes,
   ``JarvisPimApi`` and the tool schema stay as they are. The category and task
   providers are not part of this requirement and keep one process per call.

   **Acceptance Criteria:**

   * AC-1: The worker SHALL be started by the first mail call or Actor mail
     status read (not at activation), SHALL serve one request at a time in
     arrival order, and SHALL be reused by every later call.
   * AC-2: Every input value SHALL reach the worker as data, separate from the
     fixed script text of the operation, and SHALL NOT be concatenated into any
     script text or command line. Requests and responses SHALL be single-line
     JSON objects correlated by a request identifier, and the channel SHALL
     carry nothing else; diagnostics SHALL NOT contain subjects, addresses,
     mail text or raw exception message text. An unexpected worker failure that
     matches no ``PIM:<code>`` marker SHALL be logged at warning level using
     only structured non-message metadata (exception type name and numeric
     ``HResult`` when available) while still returning ``unavailable`` to the
     caller; a known ``PIM:<code>`` marker SHALL log only its code at debug
     level.
   * AC-3: The worker SHALL keep its Outlook session between requests. A request
     with ``background: true`` SHALL use a running Outlook only and fail with
     ``unavailable`` otherwise, never starting it; any other request SHALL start
     Outlook when it is not running. A session that Outlook closed or restarted
     SHALL be re-established under the same rule before the request runs.
   * AC-4: The time limits of ``REQ_OLK_MAILREAD`` AC-4 and ``DES_OLK_MAILREAD``
     (30 s attach, 60 s start, 60 s background) SHALL apply from the moment a
     request is sent to the worker; waiting behind another request SHALL NOT
     count. A request that exceeds its limit SHALL fail with ``timeout``.
   * AC-5: A timeout, a worker that exits, a broken channel, a response that is
     not valid, or a COM disconnect during a request SHALL terminate the worker
     process; the request SHALL fail with ``timeout`` or ``unavailable``,
     requests waiting SHALL run on a freshly started worker, and a request that
     was already sent SHALL NOT be sent again, so a write is never repeated.
   * AC-6: The worker SHALL exit after 60 s without a request, because a held
     COM session keeps a closed Outlook running, and SHALL be terminated when
     the Outlook provider is disposed (``jarvis.outlook.enabled`` set to
     ``false``, deactivation); afterwards no worker process SHALL remain and
     requests still waiting SHALL fail with ``unavailable``.
   * AC-7: On a non-Windows platform every call SHALL fail with ``unavailable``
     without starting a process.
   * AC-8: The results, the error codes, the unread state, the S/MIME
     pre-check and every other behavior required by ``REQ_OLK_MAILREAD``,
     ``REQ_OLK_MAILWRITE`` and ``REQ_OLK_MAILATTACHMENT`` SHALL be the same as
     with one process per call.


.. req:: Outlook COM Mail Write Operations
   :id: REQ_OLK_MAILWRITE
   :status: implemented
   :priority: required
   :implements: US_PIM_MAILWRITE
   :links: REQ_PIM_MAILWRITE; REQ_PIM_MAILTOOL; REQ_OLK_MAILREAD; REQ_OLK_ENABLE

   **Description:**
   The ``mail`` facet of the Outlook COM provider SHALL implement the write
   operations of ``REQ_PIM_MAILWRITE`` against classic Outlook through the same
   COM automation as ``REQ_OLK_MAILREAD``, and SHALL handle the quirks of
   Outlook writes inside the provider so that Actors need no scripts of their
   own. The write capabilities are offered together with the facet whenever
   ``jarvis.outlook.enabled`` is ``true``; there is no separate switch.
   ``assignScope`` and ``ensureScope`` of the acceptance criteria below are the
   operations by folder; ``REQ_OLK_SCOPEMODE`` AC-8 and AC-9 define them when the
   User assigns mail by category.

   **Acceptance Criteria:**

   * AC-1: Every write operation SHALL resolve its mail as in
     ``REQ_OLK_MAILREAD`` AC-3 and AC-4 and SHALL check the message class of
     the mail before opening it; a mail whose message class starts with
     ``IPM.Note.SMIME`` SHALL fail with ``needsUserInteraction`` without being
     opened, so that no PIN dialog appears. ``reveal`` is the one exception
     (AC-8).
   * AC-2: A property change SHALL be made on a freshly opened item of the
     mail, saved, and the item SHALL be closed discarding further changes so
     that a cached Exchange mailbox flushes the change; the provider SHALL then
     read the mail back and compare it with the requested state, and SHALL
     fail with ``unavailable`` on a difference.
   * AC-3: Reading the state back SHALL NOT change the unread state of the
     mail, and ``setFlag`` SHALL restore the unread state the mail had before
     the call when the flag change altered it.
   * AC-4: ``setFlag`` SHALL map open to the marked follow-up state (with the
     given due date as start and due date), complete to the completed state and
     clear to no flag; ``getMessage`` and ``listMessages`` report these as
     ``open``, ``complete`` and ``none`` (``REQ_OLK_MAILREAD`` AC-7).
   * AC-5: ``assignScope`` SHALL move the mail into the direct child folder of
     the default Inbox of the account of the mail whose name equals the scope,
     SHALL never create that folder and SHALL refuse ``@Inbox`` and ``@Sent``.
     Because a move
     changes the ``EntryID`` of the mail, the returned ``ref`` SHALL be taken
     from the moved mail (its Message-ID where present, else its new
     ``EntryID``). A "message has been changed" conflict SHALL be retried up to
     three times with a short pause before the call fails with ``unavailable``.
   * AC-6: ``ensureScope`` SHALL create the scope as a direct child folder of
     the default Inbox that holds mail items, with exactly the scope name; an
     existing folder with that name (matched as Outlook matches folder names)
     SHALL be left untouched.
   * AC-7: ``createReplyDraft`` SHALL create the reply with Outlook's reply or
     reply-all of the freshly opened original, insert the reply text above the
     signature and quoted original while preserving HTML signature and
     quoted-original formatting when the draft is HTML (falling back to plain
     text prepend otherwise), and save it into the drafts folder before
     returning. The provider SHALL contain no call that sends a mail and no
     call that deletes a mail or folder. Live classic Outlook verification of
     signature and quote formatting preservation is required during
     Implementation / User Validation.
   * AC-8: ``reveal`` SHALL open the mail or draft in an Outlook window, starting
     Outlook as in ``REQ_OLK_MAILREAD`` AC-4. For a certificate-protected mail that
     no window shows it SHALL fail with ``needsUserInteraction`` without opening it,
     unless ``unlock`` is ``true``: then it SHALL open the mail so that Outlook asks
     the User for the unlock or PIN itself. No other operation SHALL open such a
     mail, and no PIN SHALL pass through Jarvis.
   * AC-9: Every input value, including the reply text, SHALL reach the
     PowerShell script as data and SHALL NOT be concatenated into the script
     text (``REQ_OLK_MAILREAD`` AC-10); calls are made through the worker of
     ``REQ_OLK_WORKER`` with the time limits of ``REQ_OLK_MAILREAD`` AC-11.
   * AC-10: A write operation SHALL change nothing but the named property of
     the one mail, the named folder or the one draft it creates.
   * AC-11: ``setRead``, ``setFlag`` and ``assignScope`` SHALL fail with
     ``unsupported`` for a mail that lies in the default Sent Items folder of
     its account, before anything is changed (``REQ_PIM_MAILWRITE`` AC-9).
   * AC-12: ``createForwardDraft`` SHALL create the forward with Outlook's
     forward of the freshly opened original, so that the original content and
     attachments are kept, add the recipients of ``to`` and ``cc``, put ``body``
     as plain text above the original when given, and save it into the drafts
     folder. A recipient that does not resolve SHALL fail the operation without
     a saved draft. The ``cc`` of ``createReplyDraft`` SHALL be added the same
     way. The provider SHALL still contain no call that sends a mail.


.. req:: Outlook COM Calendar Read, Write, Time Zones, and View-Only Send
   :id: REQ_OLK_CALENDAR
   :status: implemented
   :priority: required
   :implements: US_PIM_CALENDAR
   :links: REQ_PIM_CALENDAR; REQ_OLK_ENABLE; REQ_OLK_WORKER; REQ_OLK_MAILREAD

   **Description:**
   While ``jarvis.outlook.enabled`` is ``true``, the Outlook COM provider
   SHALL offer the ``calendar`` facet of ``REQ_PIM_CALENDAR`` over the Outlook
   calendars of every store, through the persistent worker of
   ``REQ_OLK_WORKER``, supporting reading, time-zone listing (K185), participant
   resolution (K186 Slice B), immediate writes for appointments without
   participants, and recurring occurrence/series handling. Public
   ``CalendarFacet`` exposes no send/cancel/respond method; an internal
   view-only bridge executes ``Send to participants`` (with optional Teams link
   via ``Display()``), cancellation send, and ``Accept`` / ``Tentative`` /
   ``Decline`` solely when invoked by the Calendar view on User click (or
   view-configured auto-send).

   **Acceptance Criteria:**

   * AC-1: The provider SHALL list ``calendars``, ``list``, ``get``, ``reveal``,
     ``timeZones``, ``resolveParticipants``, ``create``, ``update``, ``delete``,
     ``setScope``, and ``setCategories`` in ``capabilities.calendar`` and SHALL
     offer no send, invite, or respond operation on the public ``CalendarFacet``.
     The facet SHALL appear and disappear with the provider
     (``REQ_OLK_ENABLE``) and SHALL have no setting of its own.
   * AC-2: A store SHALL offer ``@Default`` (its default calendar folder) and
     each direct child folder of it that holds appointments, by folder name; a
     store without a calendar SHALL be skipped.
   * AC-3: ``listEvents`` SHALL return a running series whose first occurrence
     lies before the window as the occurrences inside the window, SHALL honour
     moved and removed occurrences, and SHALL NOT enumerate a series without
     an end beyond the window.
   * AC-4: An all-day appointment SHALL be returned as whole days
     (``REQ_PIM_CALENDAR`` AC-2) and an appointment of another time zone at its
     local time with the correct offset for its date.
   * AC-5: ``scope`` of an event SHALL be the Actor name ``X`` of the first
     Outlook category starting with the short Actor-scope prefix
     (candidate ``'* '``, or the verified safe short fallback recorded in
     ``DES_OLK_SCOPEMODE``) of the appointment, and absent when it has
     none; the provider SHALL NOT create, change or remove a category, and
     SHALL NOT use a folder for it.
   * AC-6: ``ItemRef`` ``id`` and ``account`` SHALL be short handles that keep
     working for every occurrence of a series; an unknown handle (after an
     extension reload) SHALL fail with ``staleRef`` and an item that is not an
     appointment with ``notFound``.
   * AC-7: ``background: true`` with no running Outlook, and a non-Windows
     platform, SHALL fail with ``unavailable``; a ``listEvents`` that exceeds
     60 s SHALL fail with ``timeout``.
   * AC-8: Read operations SHALL leave every appointment, its categories, the
     calendar folders and the Master Category List as they were, and no
     input value SHALL appear in a script text or a log line. Write operations
     (immediate) SHALL call ``Save()`` (never ``Send()`` or ``Display()``),
     require ``expectedModified`` and check ``LastModificationTime`` against it
     (``REQ_PIM_API`` AC-11: missing token rejected explicitly, mismatch fails
     with ``staleRef`` — no time-window read heuristic), reject
     ``update``/``delete`` when the item has participants
     (``needsUserInteraction``), re-read the item after save before returning,
     and pass all input strictly via JSON ``$in``.
   * AC-9: An event SHALL carry the names of all its Outlook categories
     (``categories``), whether it has attachments (``hasAttachments``), whether
     it is an online meeting (``onlineMeeting``) and up to 10 display names of its
     required and optional attendees (``attendees``), read without opening each
     item's recipients or body; the provider SHALL NOT make the ``listEvents``
     call fail when one of these cannot be read for an item.


.. req:: Outlook Mail Scope Mapping by Folder and Category
   :id: REQ_OLK_SCOPEMODE
   :status: implemented
   :priority: optional
   :implements: US_PIM_MAILSCOPE
   :links: REQ_OLK_MAILREAD; REQ_OLK_MAILDISCOVER; REQ_OLK_MAILWRITE; REQ_OLK_ENABLE; REQ_PIM_MAILPROVIDER; REQ_ACTOR_MAIL

   **Description:**
   The ``mail`` facet of the Outlook COM provider SHALL map the provider-agnostic
   ``scope`` of an Actor to Outlook mail by folder, by category, or by both,
   as two User settings choose. The API of ``enthali.jarvis-pim`` and the Actors
   SHALL stay as they are and speak only of ``scope``.

   **Acceptance Criteria:**

   * AC-1: ``jarvis.outlook.scope.useFolders`` (boolean, default ``true``) and
     ``jarvis.outlook.scope.useCategories`` (boolean, default ``false``) SHALL be
     declared in the ``"Features"`` group of ``packages/pim-outlook-com/package.json``.
   * AC-2: When both are ``false``, the provider SHALL act as if
     ``useFolders`` were ``true``, SHALL write one warning to the log and SHALL
     show one warning message per activation. It SHALL NOT change either setting.
   * AC-3: A change of either setting SHALL take effect for the next operation
     without a window reload and without registering the provider again; each
     operation SHALL read the settings when it starts.
   * AC-4: The category of the scope ``X`` SHALL be named ``<prefix>X``, where
     ``<prefix>`` is the short grouping prefix (candidate ``'* '``, e.g.
     ``* GenAI``; if live verification on ``hw-outlook-com`` finds ``'* '``
     unsuitable, the shortest safe fallback recorded in ``DES_OLK_SCOPEMODE``).
     A category whose name does not start with ``<prefix>`` (including legacy
     ``'Jarvis: '`` categories, which are left alone) is not Jarvis's: the
     provider SHALL NOT create, rename, recolour or delete it, and SHALL NOT
     remove it from or add it to a mail. The provider SHALL NOT delete any
     category. It creates a missing ``<prefix>X`` in the master category list
     of the store of the mail with no colour and leaves an existing one
     unchanged.
   * AC-5: The ``scope`` of a mail SHALL be derived in this order: (1) when
     ``useCategories`` is ``true`` and the mail carries a ``<prefix>X`` category,
     ``X`` (with two or more, the first in the order Outlook lists them);
     (2) when ``useFolders`` is ``true`` and the mail lies in a direct child
     folder of the Inbox, the name of that folder; (3) ``@Inbox`` for any other
     mail of the Inbox hierarchy; ``@Sent`` for the Sent Items folder. With
     ``useCategories`` ``false`` this SHALL be exactly the derivation of
     ``REQ_OLK_MAILDISCOVER`` AC-3, and no category SHALL be read.
   * AC-6: When ``useCategories`` is ``true``, ``listMessages``, ``searchMessages``,
     ``getThread`` and the resolution of a Message-ID SHALL cover the Inbox, every
     folder below it (at most ten levels and 500 folders; deeper or further folders
     are skipped with one Debug log line) and the Sent Items folder, and
     ``listMessages`` with a scope SHALL return the mails whose derived scope
     (AC-5) is that scope. Drafts, Deleted Items, Junk and every folder outside the
     Inbox hierarchy SHALL NOT be read.
   * AC-7: ``listScopes`` SHALL return ``@Inbox``, ``@Sent`` when it exists, the
     names of the direct child folders when ``useFolders`` is ``true`` and the
     names of the ``<prefix>`` categories of the store when ``useCategories`` is
     ``true``, each name once.
   * AC-8: ``assignScope`` SHALL, with only ``useCategories`` on, replace the
     ``<prefix>`` categories of the mail by the one of the scope without moving
     the mail and without changing any other category; with both on, set the
     category first and then move the mail into the folder of the scope
     (``REQ_OLK_MAILWRITE`` AC-5), so that a failed move leaves the category and
     repeating the call finishes the work. A scope whose category (when
     ``useCategories`` is on) or folder (when ``useFolders`` is on) does not exist
     SHALL fail with ``notFound`` without changing the mail. ``@Inbox`` and
     ``@Sent`` and the Sent Items rule of ``REQ_OLK_MAILWRITE`` AC-11 SHALL stay.
   * AC-9: ``ensureScope`` SHALL create what the active settings need and nothing
     else (the folder of ``REQ_OLK_MAILWRITE`` AC-6, the category of AC-4), report
     ``exists`` as true only when everything needed existed and ``created`` as true
     when anything was created. With ``useCategories`` on it SHALL refuse a name
     that contains a comma or a semicolon with ``unsupported``.
   * AC-10: ``getScopeStatus`` SHALL count, for each requested name, the mail
     whose derived scope (AC-5) is that name, each mail once, within the time
     rules of ``REQ_ACTOR_MAIL`` AC-17, and SHALL change nothing.
   * AC-11: Every category name and scope name SHALL reach the script as data and
     SHALL NOT be concatenated into the script text (``REQ_OLK_MAILREAD`` AC-10).
   * AC-12: With ``useFolders`` ``true``, ``listMessages`` (every filter) and
     ``searchMessages`` with the scope ``@Inbox`` SHALL NOT return a mail that lies
     in a direct child folder of the Inbox, with or without a ``<prefix>``
     category; the scope of every returned mail SHALL be ``@Inbox``.


.. req:: Outlook Mail Scope Background Sync
   :id: REQ_OLK_SCOPESYNC
   :status: implemented
   :priority: optional
   :implements: US_PIM_MAILSCOPE
   :links: REQ_OLK_SCOPEMODE; REQ_OLK_WORKER; REQ_OLK_MAILWRITE; REQ_ACTOR_MAIL

   **Description:**
   While ``jarvis.outlook.scope.useCategories`` is ``true``, the Outlook COM
   provider SHALL bring the existing mail of the known Actors into line with the
   chosen mapping in the background, in small idempotent steps that never hold up
   the worker for long.

   **Acceptance Criteria:**

   * AC-1: The sync SHALL run only while ``jarvis.outlook.enabled`` and
     ``useCategories`` are ``true``, Outlook is running (it SHALL never start
     Outlook) and the provider knows Actor names. The names are those of the latest
     ``getScopeStatus`` call; without names the sync is idle.
   * AC-2: For each known name ``X``, a pass SHALL (a) add ``<prefix>X`` to each mail
     of the direct child folder ``X`` of the Inbox that lacks it, and, only when
     ``useFolders`` is ``true``, (b) move each mail that carries ``<prefix>X`` and
     lies in the Inbox itself or in another direct child folder of the Inbox into the
     folder ``X`` (creating the folder when the name is known and the folder is
     missing). The category wins: a mail in folder ``B`` with the category of ``X``
     goes to ``X`` and is not relabelled ``B``. Mail deeper in the hierarchy, in
     Sent Items and mail with two or more ``<prefix>`` categories SHALL NOT be moved
     or relabelled.
   * AC-3: A change SHALL set the category first and move second, SHALL keep the
     unread state, the follow-up flag and every other property of the mail, and a
     repeated pass SHALL change nothing.
   * AC-4: Each step of the sync SHALL be one worker request that changes at most 10
     mails and ends within 5 seconds, so that it is far below the 60 second limit of
     ``REQ_OLK_MAILREAD`` AC-11; between steps the provider SHALL let waiting tool and
     indicator requests run first. A mail that fails SHALL be skipped for the rest of
     the pass and counted.
   * AC-5: A change of ``jarvis.outlook.enabled``, of either scope setting, or of the
     known names SHALL mark the sync dirty. The sync SHALL stop after the step in
     progress, apply no further step under the old settings, and start a new pass
     under the new ones.
   * AC-6: A pass SHALL start when the sync is dirty and otherwise at most once every
     10 minutes; a pass that finds no work ends. Each finished or stopped pass SHALL
     write one Info log line with counts only, no subject, address or name.
   * AC-7: Turning a setting off SHALL stop the sync and undo nothing.
   * AC-8: A ``timeout`` or ``unavailable`` SHALL end the pass with one warning and no
     message to the User; the next trigger tries again.
   * AC-9: The sync SHALL NOT delete or send mail, delete a folder or a category, or
     read or change a mail outside the Inbox hierarchy, and SHALL add or remove only
     ``<prefix>`` categories.
   * AC-10: The read of ``getScopeStatus`` SHALL stay read-only (``REQ_ACTOR_MAIL``
     AC-8); the sync is a separate activity of the provider that the read only
     informs of the names.
   * AC-11: After the last work step of a completed pass, the sync SHALL audit the
     mail of the Inbox hierarchy for conflicts (two or more ``<prefix>`` categories)
     and orphans (a ``<prefix>Z`` whose ``Z`` is not a known name) and report them
     through ``JarvisPimApi.reportSyncFindings`` (``REQ_PIM_SYNCFINDINGS``), at most
     once per completed pass and only when the set differs from the last reported
     one. A mail with a conflict SHALL still not be moved or relabelled. The audit
     SHALL obey AC-4 and AC-9, and SHALL NOT report subject, sender or body.
