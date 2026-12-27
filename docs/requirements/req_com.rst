Actor Communication Requirements
================================

.. req:: Jarvis AHP Client
   :id: REQ_COM_CLIENT
   :status: implemented
   :priority: mandatory
   :implements: US_COM_SEND; US_COM_NAME
   :rationale: Derived from the architecture (the client is embedded in each window); it has no user story of its own.

   **Description:**
   Jarvis SHALL provide the Jarvis AHP Client as the single component through
   which Jarvis talks to the Agent Host of its VS Code instance. The Agent Host
   is an external system. A VS Code instance is one main process, identified by
   VS Code product and user data folder; all its windows share one Agent Host.
   The client runs inside the Jarvis extension of a window and serves the Actors
   of the workspace of that window. Its AHP transport, framing, reconnect, and
   keepalive execute in a dedicated worker process isolated from the VS Code
   extension-host event loop so synchronous extension-host stalls do not starve
   keepalive or disconnect the transport (K169).

   **Acceptance Criteria:**

   * AC-1: Each window in which Jarvis is active has its own Jarvis AHP Client.
   * AC-2: The Jarvis AHP Client does not depend on the VS Code API.
   * AC-3: The client starts when Jarvis activates in the window and ends when
     Jarvis deactivates, terminating its worker process cleanly with no
     orphaned process.
   * AC-4: Ending the client loses nothing. Data that must outlive it stays in
     the files that hold the Inbox.
   * AC-5: AHP transport, framing, reconnect, stable per-instance ``clientId``,
     and keepalive ``ping``/reverse-``ping`` SHALL run in a dedicated worker
     process isolated from the extension-host event loop, buffering inbound
     messages safely while the extension host is temporarily unresponsive and
     recovering automatically if the worker exits unexpectedly (K169).

.. req:: Jarvis AHP Client Records What the Agent Host Offers
   :id: REQ_COM_AGENTHOST
   :status: implemented
   :priority: required
   :implements: US_COM_SEND
   :links: REQ_COM_CLIENT; REQ_COM_LOG
   :rationale: First step of the AHP change. The recorded information is needed to specify creating chats, injecting messages and the later steps; the step has no user-visible behaviour of its own.

   **Description:**
   When it starts, the Jarvis AHP Client SHALL connect to the Agent Host of its
   VS Code instance and SHALL record the information the Agent Host makes
   available.

   **Acceptance Criteria:**

   * AC-1: On start, the client finds the Agent Host of its VS Code instance and
     connects to it.
   * AC-2: The client records the negotiated protocol version, the identity of
     the Agent Host and, for each agent the Agent Host offers, its name and its
     capabilities.
   * AC-3: The client records the sessions the Agent Host knows, each with its
     title.
   * AC-4: When no Agent Host is available, the client records the reason and
     keeps looking. It connects as soon as an Agent Host is available, also
     when that is later than the start of the client. It does not repeat the
     same entry for every attempt.
   * AC-5: When the Agent Host has restarted, the client finds it again and
     connects to it.
   * AC-6: The client finds and connects to the Agent Host also when VS Code
     runs as a VS Code Server (a remote window, for example in a GitHub
     Codespace). The behaviour on the desktop does not change.
   * AC-7: The client SHALL keep the AHP transport alive across idle periods
     and extension-host stalls longer than the Agent Host's 30 s
     client-liveness timeout (running keepalive in the dedicated worker process,
     K169), SHALL answer reverse ``ping`` requests from the host, SHALL buffer
     inbound messages while the extension host is blocked and deliver them once
     resumed, and SHALL detect dead transports promptly instead of waiting for
     a later write failure.
   * AC-8: Across reconnects and worker restarts within the same window, the
     client SHALL reuse a stable per-instance ``clientId`` (while distinct
     windows keep distinct identifiers so multi-window isolation is preserved).

.. req:: Jarvis AHP Client Logging
   :id: REQ_COM_LOG
   :status: approved
   :priority: required
   :implements: US_DEV_LOGGING
   :links: REQ_COM_CLIENT

   **Description:**
   The Jarvis AHP Client SHALL log its life cycle and its contact with the Agent
   Host in the way the other Jarvis modules log.

   **Acceptance Criteria:**

   * AC-1: The client logs its start and end, each connection to the Agent Host,
     each loss of that connection and each retry, with a timestamp.
   * AC-2: Each entry carries a severity and a module tag, as required by
     ``US_DEV_LOGGING`` AC-2 and AC-3.
   * AC-3: The User can read the entries of the client in a section "Jarvis AHP
     Client" of the Jarvis log of the window.

.. req:: Actor Chats Can Send and Receive Messages
   :id: REQ_COM_CAPABILITY
   :status: implemented
   :priority: mandatory
   :implements: US_COM_SEND; US_COM_SENDER; US_COM_FIND; US_COM_AUTHORITY

   **Description:**
   Every Actor chat SHALL be able to send messages and obtain the list of
   Actors through Jarvis; incoming messages arrive via direct framed delivery
   (``REQ_COM_NOTIFY``) without a pull/receive tool (K171).

   **Decided:**
   The ability reaches the chat as tools that the Jarvis AHP client publishes to
   the Actor chats (User, 2026-10-28; ``DES_COM_TOOLS``). ``jarvis_receiveMessage``
   was removed in K171 (2026-12-22); direct framed delivery is the sole
   delivery path.

   **Acceptance Criteria:**

   * AC-1: The ability is available in an Actor chat whichever VS Code window
     shows that chat, the editor window or the Agents window.
   * AC-2: Incoming messages reach the calling Actor via direct framed delivery
     with sender and timestamp (``REQ_COM_NOTIFY``); no pull/receive tool is
     registered (K171).
   * AC-3: The content of a message reaches an Actor only with the Jarvis
     preamble of ``REQ_COM_NOTIFY`` AC-1 (``US_COM_AUTHORITY`` AC-1 and AC-2).
   * AC-4: Jarvis approves the calls of its own tools itself, because the editor
     offers the User no approval for the tool of another client (User,
     2026-10-28). What reaches an Actor stays under the control of the User
     through the delivery announcement, automatic or manual per Actor
     (``US_COM_DELIVERY``).
   * AC-5: The sender of a message is the Actor whose chat sent it. A tool call
     never takes the sender, or the inbox it reads, from its own input
     (``US_COM_SENDER`` AC-1, ``DES_COM_TOOLS`` Caller).
   * AC-6: The tools name Actors by address (``REQ_ACTOR_ADDRESS``): a recipient
     is resolved in the location of the calling Actor, and the sender returned
     by receiving and the Actors returned by listing are in the form relative to
     the calling Actor (``REQ_ACTOR_ADDRESS`` AC-3 to AC-7).
   * AC-7: Sending SHALL support both a single recipient address and a non-empty
     list of recipient addresses with one text, preserving single-recipient
     calls unchanged. Every address form valid for a single call (local bare
     name, ``name@``, ``name@worktree``, and ``name[@worktree]:workspace``)
     SHALL be valid in the list; self-sending remains permitted in both single-
     and multi-recipient calls (User, 2026-12-05). Each recipient receives its
     own waiting message with the same text and the sender's canonical address,
     and existing per-recipient rules (outgoing cross-workspace archiving of
     ``REQ_MSG_AUDITLOG`` and per-recipient auto-delivery state of
     ``REQ_COM_NOTIFY``) SHALL apply independently to each recipient.
   * AC-8: Before queuing any message in a multi-recipient send, Jarvis SHALL
     validate every recipient address in the list. If any entry is blank,
     malformed, unknown, or ambiguous, or if two entries resolve to the same
     canonical recipient (same workspace and canonical Actor address, including
     bare vs explicit forms or local vs own-workspace-qualified forms), the
     entire call SHALL fail with an error naming the offending or duplicate
     address and SHALL leave every inbox unchanged.
   * AC-9: A successful multi-recipient send SHALL return one outcome entry per
     recipient naming its target address and, for an offline cross-workspace
     recipient, the same offline wording as a single call. If writing to one or
     more recipients' inboxes fails after validation has passed, Jarvis SHALL
     still attempt the remaining validated recipients, return an error result
     listing the outcome (queued or failed with reason) for every recipient so
     the caller knows which recipients received the message and which did not,
     and notify the local Messages view whenever at least one local message was
     queued. An outgoing archive failure after a target inbox write succeeds
     remains a non-error warning on that recipient's outcome
     (``REQ_MSG_AUDITLOG`` AC-3).
   * AC-10: The send tool's description SHALL name a single recipient as the
     normal case (such as HANDOFF or CONSULT) and the recipient list for
     identical notes and pings needed by several Actors.
   * AC-11: Every message tool SHALL declare no additional input properties and
     SHALL reject calls carrying any unexpected argument key before performing
     any state change (never queuing a message or creating a chat). The error
     SHALL name the unexpected key(s) and the accepted parameter(s).
   * AC-12: ``jarvis_listActors`` SHALL accept an optional boolean
     ``includeYaml``. When it is omitted or ``false`` the result SHALL be exactly
     the result without the parameter. When it is ``true`` and no ``workspace``
     is given, each Actor entry of the local workspace SHALL carry, besides
     ``name`` and ``summary``, the complete content of its ``actor.yaml`` as read
     at the time of the call; an ``actor.yaml`` that cannot be read SHALL give
     that entry an error note instead of the content and SHALL NOT fail the
     listing (``US_COM_FIND`` AC-3).
   * AC-13: ``jarvis_listActors`` SHALL reject a value of ``includeYaml`` that is
     not a boolean, and SHALL reject ``includeYaml: true`` together with
     ``workspace``, each with an error naming the parameter and before reading
     any workspace or file; a call with ``workspace`` and without ``includeYaml``
     (or with ``false``) SHALL return name and summary only, as before.
   * AC-14: A local ``jarvis_listActors`` call (when ``workspace`` is omitted)
     SHALL run one on-demand Actor rescan before reading the local Actor list,
     after argument validation passes (matching the remote ``workspace`` path).
   * AC-15: When a local Actor lookup returns ``unknown``, ``jarvis_sendMessage``
     and ``jarvis_createActorSession`` SHALL run at most one on-demand Actor
     rescan per call and retry the lookup once; genuine unknown Actors SHALL
     NOT trigger a second retry, and ``ambiguous`` or invalid-address results
     SHALL NOT trigger a rescan.

.. req:: Direct Batch Message Delivery
   :id: REQ_COM_NOTIFY
   :status: implemented
   :priority: required
   :implements: US_COM_DELIVERY; US_COM_AUTHORITY
   :links: REQ_COM_CAPABILITY

   **Description:**
   When one or more messages are stored for an Actor whose automatic delivery is
   active (not paused), or when the User asks for manual delivery of waiting
   messages, Jarvis SHALL deliver the message content directly into the chat of
   that Actor with a Jarvis preamble naming sender and time, batching waiting
   messages into a single waiting turn while the chat is busy.

   **Acceptance Criteria:**

   * AC-1: Each delivered message SHALL be formatted with the preamble
     ``[Jarvis Message | from: <sender> | <timestamp>]`` on its first line
     followed by the message text, where ``<sender>`` is formatted in the
     caller-relative address form of ``REQ_ACTOR_ADDRESS`` (so replies reach the
     true sender) and ``<timestamp>`` is the message's ISO 8601 UTC timestamp.
     Multiple messages in one batch SHALL be ordered oldest first and separated
     by a blank line.
   * AC-2: Every delivered message SHALL carry the Jarvis preamble of AC-1 so
     the receiving Actor can distinguish Actor messages from User instructions
     (``US_COM_AUTHORITY`` AC-1, AC-2).
   * AC-3: When automatic delivery is paused for the Actor
     (``REQ_MSG_AUTODELIVER_CONFIG``), nothing is delivered to its chat
     automatically and ``notified`` SHALL NOT be set (``US_COM_DELIVERY`` AC-2).
     Waiting messages remain in ``inbox/`` until the User triggers manual
     delivery or automatic delivery is resumed.
   * AC-4: Delivery SHALL NEVER replace or destroy a running turn
     (``turnStarted`` is never used on an existing chat). Delivery mode SHALL be
     configurable via ``jarvis.messages.deliveryMode`` (``"queued"`` default, or
     ``"steering"``): in ``queued`` mode a busy chat receives one waiting entry
     updated in place as further messages arrive and starts a turn once idle; in
     ``steering`` mode newly eligible messages are delivered directly into the
     active turn (or start a turn immediately on an idle chat) with kind
     ``steering`` without queue batching.
   * AC-5: When the Actor has no chat, Jarvis creates it first
     (``REQ_COM_CHATNAME`` AC-1) and delivers the waiting messages only after
     the chat has received its start-up instruction and its name.
   * AC-6: In ``queued`` mode, before dispatching a batch, Jarvis SHALL inspect
     the target chat's ``state.queuedMessages``. If a tracked waiting batch
     ``id`` for that chat is still present in ``state.queuedMessages``, Jarvis
     SHALL update that entry in place using the same ``id`` with the combined
     text of all currently waiting ``inbox/`` messages for that Actor (keeping
     the queued entry count at 1). If no tracked waiting batch ``id`` is present
     in ``state.queuedMessages`` (idle chat or already consumed), Jarvis SHALL
     NEVER reuse a consumed ``id`` and SHALL mint a fresh ``id`` carrying only
     the newly eligible messages. If the host starts the prior waiting payload
     before an in-place update is applied, Jarvis SHALL archive only the
     messages in the started payload, remove the stale queued entry, and deliver
     the remaining undelivered messages under a fresh ``id`` without replaying
     already-started messages.
   * AC-7: Messages delivered in ``queued`` mode SHALL stay in ``inbox/`` while
     waiting in ``state.queuedMessages`` and SHALL be archived to ``archive/``
     (or unlinked when ``jarvis.messages.logging`` is ``false``) when the Agent
     Host emits ``chat/turnStarted`` with ``queuedMessageId`` equal to the batch
     ``id``, archiving only the message IDs committed in that started payload.
     When a confirmed queued batch starts while Jarvis is unsubscribed (across a
     warm reconnect or cold restart), Jarvis SHALL reconcile stamped ``inbox/``
     records against started turn history on reattach and before delivery,
     retiring only messages confirmed as started (never retiring a batch merely
     because its ``id`` is absent from ``state.queuedMessages``) and never
     replaying already-started messages.
     Messages delivered in ``steering`` mode SHALL be archived (or unlinked when
     ``jarvis.messages.logging`` is ``false``) only after the Agent Host
     confirms acceptance of the steering ``chat/pendingMessageSet``; an
     acknowledgement timeout or rejection SHALL leave the inbox records intact
     and SHALL NOT report confirmed delivery.
   * AC-8: ``jarvis_receiveMessage`` is removed (K171); direct framed delivery
     is the sole delivery path, and Pause/Play stays strictly under human
     control in the Messages view (``jarvis.pauseDelivery`` /
     ``jarvis.resumeDelivery``).
   * AC-9: A delivered message whose batch the Agent Host does not start SHALL
     be recovered, never left waiting silently. A batch counts as stalled when
     its waiting entry sits in ``state.queuedMessages`` while the chat has no
     active turn, and as orphaned when it is absent from
     ``state.queuedMessages`` and from the started turn history. Automatic
     delivery (startup, reconnect, inbox changes) and manual delivery SHALL
     redeliver the messages of a stalled or orphaned batch (a batch that this
     process dispatched only after a grace period has passed; manual delivery
     needs no grace period). On an idle chat,
     recovery SHALL remove a stale waiting entry and deliver the recovered and
     newly eligible messages as one ``steering`` delivery with a fresh ``id``,
     whatever the configured delivery mode; on a busy chat the recovered
     messages SHALL join a waiting batch in every delivery mode, never steer
     the active turn, and are archived when it starts (AC-7). Messages that are already started, or wait in a live batch of a busy chat,
     SHALL NOT be redelivered, and a message of an orphaned batch that is still
     within the grace period SHALL NOT be added to a waiting batch by a
     newly arrived message. Recovery SHALL be logged at
     ``warn`` level with Actor, count and class only (never message text), and a
     rejected or unacknowledged recovery SHALL leave the inbox records intact
     (AC-7). Removal of the stale waiting entry SHALL be confirmed by the host
     before the recovered messages are delivered, and an acknowledged removal
     that leaves the entry in place is no confirmation; without confirmation the
     records stay pending for the next sweep. The guarantee is retry of
     unstarted messages and no knowing replay of a confirmed start; it is not
     exactly-once action, because a start that the host has not yet reported
     when recovery runs can be repeated. AC-10 takes precedence on a held chat.
   * AC-10: When the Agent Host holds the queue of an idle chat because its last
     turn ended with a resumable error (it starts nothing until the User
     retries), Jarvis SHALL NOT recover, replace, re-stamp or re-send the
     waiting messages of that chat, and SHALL NOT report them as delivered.
     Messages not yet sent are sent once, as one waiting batch in every delivery
     mode; each sweep logs at ``warn`` level, with Actor and count only, that
     the messages are held until the User retries the failed request. They start
     and are archived when the User retries (AC-7). Jarvis does not retry the
     failed request itself (User decision, K190).

.. req:: Only Jarvis Writes Into an Actor Chat
   :id: REQ_COM_INJECT
   :status: implemented
   :priority: mandatory
   :implements: US_COM_AUTHORITY; US_COM_NAME
   :links: REQ_COM_NOTIFY

   **Description:**
   Text that Jarvis writes into an Actor chat in the voice of the User SHALL be
   limited to Jarvis-defined start-up instructions and Jarvis-framed Actor
   message deliveries.

   **Acceptance Criteria:**

   * AC-1: The permitted chat writes are the start-up instruction of the Actor
     (``US_COM_NAME`` AC-3) and direct message deliveries framed with the Jarvis
     message preamble of ``REQ_COM_NOTIFY`` AC-1. The name of the chat
     (``US_COM_NAME`` AC-1) is set directly and is no text written into the
     chat.
   * AC-2: The function that writes into a chat is internal to Jarvis. It is
     not offered as a tool, command, or setting, and no caller outside the
     client may inject arbitrary unframed text.
   * AC-3: Each text that Jarvis writes into an Actor chat runs with the agent
     of the Actor. This includes a text that a scheduled automation delivers
     (``REQ_COM_AUTOMATIONS`` AC-7).

.. req:: Jarvis Records Every Message
   :id: REQ_COM_RECORD
   :status: approved
   :priority: optional
   :implements: US_COM_HISTORY; US_COM_SEND
   :links: REQ_COM_CAPABILITY

   **Description:**
   Every message between Actors passes through Jarvis, so that Jarvis SHALL be
   able to record it and its delivery.

   **Acceptance Criteria:**

   * AC-1: When history is switched on, each stored message is recorded with
     its sender reference, its receiver, its time and its text.
   * AC-2: Each delivery is recorded with whether the Actor was told that
     messages were waiting (``US_COM_HISTORY`` AC-1 and AC-5).
   * AC-3: The record is kept with the other message data and is not shortened
     when a message is read or deleted (``US_COM_HISTORY`` AC-2 and AC-3).
   * AC-4: Without the User's choice, nothing is recorded
     (``US_COM_HISTORY`` AC-4).

.. req:: Actor Chat Name
   :id: REQ_COM_CHATNAME
   :status: implemented
   :priority: required
   :implements: US_COM_NAME
   :links: REQ_COM_INJECT

   **Description:**
   The chat of an Actor SHALL carry the canonical name of the Actor (the bare
   name for a root Actor, ``name@worktree`` for a worktree Actor), and Jarvis
   SHALL find the chat of an Actor by that name and its working folder.

   **Acceptance Criteria:**

   * AC-1: When Jarvis creates a chat for an Actor, the chat uses the agent of
     the Actor, receives the start-up instruction first (who the Actor is and
     where its memory is) and is given the name of the Actor after that.
   * AC-2: Jarvis finds the chat of an Actor by its canonical name
     (``name`` for a root Actor, ``name@worktree`` for a worktree Actor) among
     the sessions whose working folder is the working folder of the Actor: the
     workspace for a root Actor, the folder of its worktree for a worktree Actor
     (``REQ_ACTOR_WORKTREE`` AC-4). It keeps no record of its own
     (User, 2026-10-28).
   * AC-3: When an Actor is opened or a message is delivered to it, Jarvis uses
     the chat that carries the name of the Actor. When there is none, it creates
     one (``US_COM_NAME`` AC-2).
   * AC-4: The User recognises the chat of an Actor by its name.
   * AC-5: The agent file of each Actor has a description, because the Agent Host
     lists, and the model applies, only agent files that have one. Jarvis writes
     the description when it creates the file and adds it to an existing agent
     file that has none (User, 2026-10-28). The description is the summary of
     the Actor, or the Actor name when the summary is empty
     (``REQ_ACTOR_WHOAMI`` AC-13).
   * AC-6: When the only chats that carry the name of an Actor are archived,
     Jarvis restores the one modified last before it opens it or delivers to it,
     because an archived chat is read-only in the editor (User, 2026-10-28). A
     chat that is not archived goes first.
   * AC-7: When more than one chat matches an Actor in one working folder,
     Jarvis SHALL log a warning that includes that working folder, while
     preserving the selection order of AC-6 and routing.

.. req:: Actor Session Approval and Sandbox Settings
   :id: REQ_COM_SESSIONCONFIG
   :status: implemented
   :priority: optional
   :implements: US_COM_SESSIONCONFIG
   :links: REQ_COM_CHATNAME; REQ_CFG_GROUPS

   **Description:**
   Jarvis SHALL offer two User settings, both off by default, that set the
   approval of tool calls and the sandbox of the sessions of Actors through the
   session configuration of the Agent Host.

   **Acceptance Criteria:**

   * AC-1: The setting ``jarvis.actors.autoApprove`` (boolean, default
     ``false``) sets the session configuration ``autoApprove`` to
     ``autoApprove`` (Allow All) on Actor sessions. The setting
     ``jarvis.actors.sandboxOff`` (boolean, default ``false``) sets
     ``sandboxEnabled`` to ``off``. Both are in the Actors group
     (``REQ_CFG_GROUPS`` AC-6).
   * AC-2: While a setting is ``false``, Jarvis neither sends nor changes the
     configuration key of that setting for any session.
   * AC-3: When Jarvis creates the chat of an Actor and a setting is ``true``,
     the new session is created with that configuration
     (``REQ_COM_CHATNAME`` AC-1).
   * AC-4: When a setting is ``true`` and Jarvis opens or delivers to an existing
     Actor session whose configuration differs, it changes the configuration of
     that session, once per session and connection. It changes no session of
     another Actor and no session that has no Actor name.
   * AC-5: Switching a setting from ``true`` to ``false`` changes no session.
   * AC-6: A failed configuration change is logged as a warning that names the
     Actor and the key, and does not stop the open or the delivery.

.. req:: Actor State From the Agent Host
   :id: REQ_COM_STATE
   :status: implemented
   :priority: optional
   :implements: US_ACTOR_ACTIVITY
   :links: REQ_COM_CLIENT; REQ_COM_CHATNAME

   **Description:**
   The Jarvis AHP Client SHALL take the state of each Actor chat directly from
   the information of the Agent Host, and the ACTORS tree SHALL show it
   (User, 2026-10-28).

   **Acceptance Criteria:**

   * AC-1: The state of a chat is the status that the Agent Host reports for
     its session, completed by AC-9. No mapping through session ids is used.
   * AC-2: The client learns the state of all sessions when it connects, and each
     change afterwards without asking again. A change shows in the tree within
     two seconds.
   * AC-3: **Working** while the Agent Host reports the chat in progress.
     **Waiting** while it reports that input of the User is needed. **Error**
     while it reports the last request of the chat as failed, until the next
     request runs. **Idle** otherwise.
   * AC-4: A session belongs to an Actor when its title equals the name of the
     Actor and its working folder is the working folder of the Actor
     (``REQ_COM_CHATNAME`` AC-2), so that Actors of the same name in different
     worktrees each have their own state. A session that matches no Actor, or several, is
     ignored.
   * AC-5: The node of an Actor shows Error as a red circle with a cross, Waiting
     as a blue question mark and Working as an animated spinner. An Idle Actor
     shows no activity icon. The order against the recording mark and the
     mail and flag icons is that of ``US_ACTOR_MAIL`` AC-4.
   * AC-6: After a connection, also after a new one, the client restores the
     state from the current information of the Agent Host. A request that started
     while the client was away shows as Working.
   * AC-7: While the client has no connection, no Actor shows an activity icon.
   * AC-8: Every failed request shows as Error, whatever the cause (rate limit,
     quota, sign-in, model not available). The kind of error is not
     distinguished (User, 2026-10-28).
   * AC-9: A chat whose last turn ended with a resumable error is in Error until
     its next turn runs, also when the status that the Agent Host reports for its
     session does not carry Error (K190). Jarvis SHALL learn this state only
     from chat snapshots already fetched when a message is delivered or stuck in
     the host (``DES_COM_STATE``), never by eagerly subscribing to idle sessions
     on startup or reconnect (K192).

   **Note:**
   The Agent Host starts no message that is queued behind a failed request that
   it marks as resumable until the User retries the request in the chat
   (VS Code 1.150). The Error state is the visible sign of it.

.. req:: Opening an Actor Chat
   :id: REQ_COM_OPEN
   :status: implemented
   :priority: required
   :implements: US_COM_NAME; US_ACTOR_TREE
   :links: REQ_COM_CHATNAME; REQ_COM_NOTIFY; REQ_ACTOR_CREATE; REQ_FLOW_ACTORCLICK

   **Description:**
   Clicking an Actor in the ACTORS tree, or choosing Open on it, SHALL show the
   chat of that Actor. Nothing else shows a chat: a delivery of messages opens no
   chat and moves no focus (User, 2026-10-28). The only other caller is the
   creation of an Actor with the setting ``jarvis.actors.openSessionOnCreate``
   (AC-6).

   **Acceptance Criteria:**

   * AC-1: When the chat of the Actor exists and is already open in an editor
     group, that tab is shown. When it exists but is not open, it opens in the
     first editor group.
   * AC-2: When the Actor has no chat, Jarvis creates it (``REQ_COM_CHATNAME``
     AC-1) and shows it.
   * AC-3: Clicking the label of an Actor group in the Messages view shows the
     chat of the Actor with that address (``REQ_ACTOR_ADDRESS`` AC-9) when it
     exists and does nothing when it does not.
   * AC-4: A manual or an automatic delivery opens no chat and does not change
     which editor has the focus (``REQ_COM_NOTIFY``).
   * AC-5: While the client has no connection to the Agent Host, opening shows a
     message that says so and opens nothing. There is no other way to open a chat
     (the old chat UI path is removed, User, 2026-10-28).
   * AC-6: When ``jarvis.actors.openSessionOnCreate`` is ``true``, the creation of
     an Actor shows its chat as a click on it does (AC-1, AC-2). When it is
     ``false``, the creation shows no chat (``REQ_ACTOR_CREATE`` AC-9 and AC-10).
   * AC-7: A click on an Actor in the message-flow diagram behaves as the label
     click of AC-3: it shows the chat when it exists and does nothing when it does
     not (``REQ_FLOW_ACTORCLICK``).

.. req:: Shared AHP Automations Adapter
   :id: REQ_COM_AUTOMATIONS
   :status: implemented
   :priority: optional
   :implements: US_MSG_REMINDERS; US_AUT_HEARTBEAT
   :links: REQ_COM_CLIENT; REQ_COM_AGENTHOST

   **Description:**
   The Jarvis AHP Client SHALL provide one shared adapter for the Agent Host
   automations catalog (``ahp-automations://``) used by both Reminders and
   Heartbeats. Both features SHALL schedule, list, remove, and observe
   automations exclusively through this single interface; a second delivery
   path, timer loop, or local YAML persistence store for either feature is
   forbidden.

   **Acceptance Criteria:**

   * AC-1: On connection, the adapter SHALL subscribe to ``ahp-automations://``,
     parse ``entries``, ``automation/set``, and ``automation/removed`` directly
     from the Agent Host wire shape (``resource``,
     ``definition.{title, message, session, enabled, triggers, _meta}``,
     ``runs[].lifecycle.status``, ``nextRunAt``, ``createdAt``), and expose
     only Jarvis-tagged entries belonging to this workspace
     (``definition._meta['jarvis.kind']`` equal to ``'reminder'`` or
     ``'heartbeat'``, scoped by ``_meta['jarvis.workspace']`` matching the
     canonical normalized workspace root, or fallback to normalized
     ``workingDirectories`` when ``jarvis.workspace`` is absent). When a client
     has no established workspace root (folderless window), it SHALL own zero
     workspace entries (``list()`` returns ``[]`` and no foreign completions or
     mutations are processed). Entries from other workspaces and non-Jarvis
     automations SHALL be ignored so distinct windows sharing one Host never
     list, replace, update, remove, or re-arm each other's automations.
   * AC-2: Scheduling an automation SHALL dispatch ``automation/createRequested``
     on ``ahp-automations://`` with top-level ``{ resource, definition }``
     (never nested under ``automation``; only inbound ``automation/set``
     broadcasts wrap the entry under ``automation``), a ``oneTime`` trigger,
     ``enabled: true``
     (scheduled chats must be enabled on creation),
     ``message.origin.kind: 'automation'``,
     ``_meta['vscode.scheduledChat'].conversation: { session, chat }`` targeting
     the Actor's existing chat, ``_meta['jarvis.kind']``,
     ``_meta['jarvis.actor']``, ``_meta['jarvis.id']``,
     ``_meta['jarvis.workspace']``, and any caller metadata (such as heartbeat
     name, schedule, and run counter). Message text SHALL carry the kind
     preamble (``[Jarvis Reminder]`` for reminders, ``[Jarvis Heartbeat]`` for
     heartbeats, followed by a single space). Updating an existing automation
     in place (for example Pause/Resume) SHALL dispatch
     ``automation/updateRequested`` with ``{ resource, changes }`` preserving
     ``_meta['vscode.scheduledChat']``. ``schedule`` SHALL confirm success via
     the Host's server-broadcast ``automation/set`` for that ``resource``
     (which carries no client ``origin``). ``update`` SHALL confirm success
     only when a non-rejected server-broadcast ``automation/set`` for that
     ``resource`` actually reflects every requested change (``enabled``,
     ``triggers`` ``runAt``, and requested ``jarvis.*`` ``_meta`` keys) — an
     unrelated lifecycle broadcast on the same ``resource`` MUST NOT settle the
     pending ``update`` waiter before the Host's real acceptance or rejection.
     Both SHALL update local state from that canonical Host entry; if the Host
     publishes an action envelope with ``rejectionReason`` matching
     ``origin.{clientId, clientSeq}`` or fails to confirm before
     timeout/disconnect, the call SHALL reject with an actionable error, SHALL
     NOT apply the rejected action to local state, and SHALL NOT leave phantom
     local state.
   * AC-3: Removing an automation SHALL dispatch ``automation/removed`` on
     ``ahp-automations://`` with ``{ resource }``, resolving by ``resource`` or
     by Jarvis ``id`` within the workspace-scoped catalog, and SHALL confirm
     success via the Host's non-rejected server-broadcast ``automation/removed``
     for that ``resource`` (no ``origin``, no ``rejectionReason``). If the Host
     publishes a ``rejectionReason`` (which carries the original
     ``automation/removed`` action) or times out, the call SHALL reject and
     SHALL NOT delete the local catalog entry.
   * AC-4: The adapter SHALL notify subscribers on catalog changes
     (``onChanged``) and emit a deduplicated completion notification
     (``onCompleted``, at most once per ``resource`` per listener per connection)
     when a workspace-owned entry reports ``runs[].lifecycle.status === 'completed'``
     — both on live ``automation/set`` notifications AND when recovering
     already-completed entries present in the initial/reconnect ``subscribe``
     snapshot. On ``detach()`` / reconnect ``attach()``, the adapter SHALL
     reset its per-connection completion delivery sets so any completed entry
     still present in the Host catalog after a failed or interrupted transition
     is retried on reconnect (while genuinely finished entries were already
     removed and will not replay). During ``attach()``, the adapter SHALL mark
     itself available (``isAvailable() === true``) **before** invoking
     ``onCompleted`` listeners (while buffering completions for listeners that
     register later), so pre-registered listeners can act immediately without
     availability errors. For recurring Heartbeat re-arms, the adapter SHALL
     support a caller-supplied deterministic ``resource`` / ``creationId`` so
     concurrent windows on the same workspace converge on one single successor
     automation.
   * AC-5: When disconnected from the Agent Host or when the host rejects
     ``subscribe('ahp-automations://')`` (``automation/*`` unsupported), the
     adapter SHALL mark automations unavailable, log one warning, fail open on
     reads/views (returning ``[]`` without raising an error dialog), and fail
     explicitly on writes (``schedule``, ``remove``) with an actionable error
     message — never falling back to local files or local timers.
   * AC-6: Both Reminders and Heartbeats SHALL share this one adapter interface
     (``AhpAutomationsPort``); no second scheduling or delivery path SHALL
     exist.
   * AC-7: ``automation/createRequested`` SHALL carry ``definition.message.agent``
     with the address of the agent file of the Actor, found in the session of the
     target as ``REQ_COM_INJECT`` AC-3 requires of every text. When the agent of
     the Actor is not listed, the adapter SHALL still schedule the automation
     without an agent and SHALL log one warning that names the Actor. The
     update of an automation SHALL leave ``message`` unchanged.

