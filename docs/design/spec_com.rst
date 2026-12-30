Actor Communication Design Specifications
=========================================

Specifications for the AHP change. The first part (client module, discovery,
logging) describes step 1: the Jarvis AHP Client, embedded in the Jarvis
extension, connects to the Agent Host and records what it offers. The second
part (tools, inbox, writing into a chat, session binding) describes the message
path that follows. The first implementation (``35cbb4f``) ran against the real
Agent Host; its findings are part of this text. Statements marked **To
confirm** are assumptions that no run has checked yet.

.. design:: Jarvis AHP Client Module
   :id: DES_COM_CLIENTMODULE
   :status: implemented
   :details: REQ_COM_CLIENT
   :links: DES_ACTOR_SESSIONRESET; DES_COM_AHPDISCOVERY; DES_COM_LOGGING

   **Description:**
   The Jarvis AHP Client is a module in ``packages/core/src/engine/ahp/``. It
   runs in the extension host of each window. It is a module of its own so that
   it can later move into a process of its own without a rewrite.

   **No dependency on VS Code (``REQ_COM_CLIENT`` AC-2):** No file of the module
   imports ``vscode``. An ESLint rule ``no-restricted-imports`` for the folder
   enforces this. What the module needs from the extension reaches it as
   arguments:

   * ``userDataDir``: the user data folder of the VS Code instance. The
     extension derives it from the storage folder of the extension
     (``context.globalStorageUri``): it takes the last path segment
     ``globalStorage``, requires the segment ``User`` before it, and drops a
     trailing ``profiles/<id>`` of a non-default profile. The Agent Host
     registry lives in that folder (``DES_COM_AHPDISCOVERY``). Verified for the
     default profile on Windows. **To confirm:** non-default profiles, and
     remote windows other than the Codespace (WSL, SSH), whose folder holds no
     registry entry; there the fallback folders apply, else the client keeps
     looking (``DES_COM_AHPDISCOVERY`` Retry).
   * ``fallbackUserDataDirs``: further user data folders to search when
     ``userDataDir`` holds no live entry (``DES_COM_AHPDISCOVERY`` step 1). The
     extension passes the user data folder of the desktop product, which a VS
     Code Server uses for its registry. It is derived like the server does:
     ``VSCODE_PORTABLE`` (``user-data``), else ``VSCODE_APPDATA``, else the
     application data folder of the platform (Linux ``$XDG_CONFIG_HOME`` or
     ``~/.config``), each with the ``nameShort`` of the product (``Code``,
     ``Code - Insiders``) from ``product.json`` of the application.
   * ``log``: a function taking severity and text (``DES_COM_LOGGING``).

   **Interface in step 1:** ``start()`` and ``dispose()``.

   **Interface in the message path step:** ``listActorChatSessions()``,
   ``createActorChatSession(actor)``, ``findActorChatSessions(name, workingFolder)`` and
   ``disposeChatSessions(address, sessions)`` (``DES_COM_BINDING``),
   ``readActorChatHistory(actorName, workingFolder)`` and
   ``onToolCallComplete(listener)`` (``DES_ACTOR_RECENTFILES``), the
   announcement of waiting messages (``DES_COM_INBOX``) and the registration
   of tools with a handler each (``DES_COM_TOOLS``). The function that queues
   text into a chat is private to the module (``DES_COM_INJECT``). The
   handlers and the announcer sit in ``packages/core/src/engine/sessions/``
   and also hold no ``vscode`` import; the extension passes the inbox, the
   Actor scanner and the log to them. The client names itself ``jarvis-core``
   towards the Agent Host; a later change of the name makes the filter entry
   of the Agents window new (``FI-2026-10-27``). A window serves the first
   folder of its workspace; a multi-root window is not covered.

   **Life cycle (``REQ_COM_CLIENT`` AC-1, AC-3 and AC-4):**

   * ``activate`` of the extension creates the client and calls ``start()``.
     ``start()`` returns at once; discovery and connection run in the
     background. The activation of Jarvis does not wait for the Agent Host
     and does not fail when the host is missing.
   * ``deactivate`` calls ``dispose()``: pending waits are cancelled, the
     connection to the Agent Host is closed, and the end is logged once.
   * The client keeps nothing that must survive its end. Messages stay in the
     files of the Inbox.

   **Tools:** In step 1 the client provides no tools. In the message path step
   it publishes the tools of ``DES_COM_TOOLS``.

   **Dedicated worker process (K169, ``REQ_COM_CLIENT`` AC-3/AC-5):**

   * **Runtime mechanism:** ``child_process.fork()`` spawns a dedicated Node
     child process running the bundled worker entry ``out/ahpWorker.js`` with
     ``env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }`` (matching
     ``packages/recorder/src/engine.ts``) and ``stdio: ['ignore', 'ignore',
     'pipe', 'ipc']``. This provides true OS process isolation, native Node
     IPC without a custom named-pipe server on Windows/macOS/Linux, and a clean
     boundary for potential future remote-host features.
   * **Process boundary:** The worker (``workerMain.ts``, importing zero
     ``vscode`` APIs) owns registry discovery (``registry.ts``), the WebSocket
     transport and JSON-RPC framing (``connection.ts``), keepalive ``ping``
     (10 s / 15 s) and reverse-``ping`` replies, reconnect backoff (1 s to
     8 s), stable per-instance ``clientId`` (supplied by the parent so it
     survives worker restarts), and ``initialize`` / paginated
     ``listSessions`` recording (emitted back as IPC ``log`` events). The
     extension-host facade (``AhpClient`` in ``client.ts``, backed by
     ``workerClient.ts``) retains ``MessagePath``, ``SessionState``,
     ``AhpAutomationsAdapter``, and all local callback closures, exposing the
     unchanged public ``AhpClient`` interface. Production defaults to
     ``workerMode: 'process'``; ``workerMode: 'inline'`` remains available for
     isolated unit tests that inject ``isPidAlive`` or run in-process.
   * **Typed IPC protocol (``workerProtocol.ts``):**

     - Parent to worker: ``start`` (config including ``clientId`` and queue
       limits), ``rpc.request`` (``id``, ``method``, ``params``, optional
       ``timeoutMs``), ``rpc.dispatch`` (``channel``, ``clientSeq``,
       ``action``), ``ack`` (monotonic ``seq``), ``shutdown``.
     - Worker to parent: ``ready`` (``connectionId``, ``initResult``,
       ``sessions``, ``cutOff``), ``disconnected`` (``connectionId``,
       ``reason``), ``rpc.response`` (``id``, ``result`` or serialized error),
       ``notification`` (``seq``, ``method``, ``params``), ``log`` (``seq``,
       ``severity``, ``text``), ``shutdown.complete``.
   * **Bounded buffering and timeouts:** While the parent extension host is
     temporarily unresponsive, the worker buffers unacknowledged outbound
     ``notification`` and ``log`` events in an ordered FIFO queue bounded by
     ``ipcQueueMax`` (default ``1000``) and ``ipcQueueMaxAgeMs`` (default
     ``300 000`` ms, well above observed >46 s stalls). On overflow, oldest
     ``log`` entries are dropped first; only if still full are oldest
     ``notification`` entries dropped, incrementing a dropped counter and
     emitting a ``warn`` log on resume. Parent-side IPC RPC promises time out
     at ``requestTimeoutMs + 5 000`` ms so a hung worker never wedges callers.
   * **Crash recovery and clean shutdown:** On unexpected worker exit while not
     disposed, the parent rejects all pending IPC RPCs, marks ``ready = false``,
     detaches ``MessagePath`` and ``AhpAutomationsAdapter``, clears
     ``SessionState``, logs the exit code/signal and buffered stderr, and
     respawns with exponential backoff (1 s to 8 s, reset on ``ready``)
     reusing the same ``clientId``. On ``dispose()``, the parent sends
     ``shutdown``, waits up to ``shutdownTimeoutMs`` (default ``2 000`` ms),
     then calls ``child.kill()``. The worker listens to
     ``process.on('disconnect')`` to close its WebSocket and call
     ``process.exit(0)`` immediately, preventing orphaned processes even on
     parent crash or ``SIGKILL``.
   * **Entry resolution and VSIX bundling:** ``packages/core/build.js`` builds
     both ``out/extension.js`` and standalone ``out/ahpWorker.js`` (CJS,
     ``node20``, ``ws`` bundled, no ``vscode`` external).
     ``packages/core/.vscodeignore`` already ships ``out/**``, so
     ``vsce package --no-dependencies`` includes ``out/ahpWorker.js``. At
     runtime, the worker script path resolves ``options.workerScriptPath``,
     then ``path.join(__dirname, 'ahpWorker.js')`` (bundled VSIX), then
     ``path.join(__dirname, 'workerMain.js')`` (``tsc`` / test output).
   * **Stall-simulation verification oracle:** An integration test runs the
     real built worker against a fake Agent Host (pipe/TCP) while blocking the
     parent event loop synchronously past the 30 s client-liveness window,
     verifying that worker keepalive pings continue on schedule without
     disconnect, queued inbound notifications deliver in order once unblocked,
     and ``dispose()`` leaves no orphaned worker process.

.. design:: Agent Host Discovery and Recording
   :id: DES_COM_AHPDISCOVERY
   :status: implemented
   :details: REQ_COM_AGENTHOST
   :links: DES_COM_CLIENTMODULE

   **Description:**
   How the client finds the Agent Host and what it records in the first step.

   **Finding the host:**

   1. Read the endpoint registry of the VS Code instance:
      ``<userDataDir>/agent-host/local-endpoint/entries/*.json`` (default
      folder on Windows ``%APPDATA%\Code``). Source: ``FI-2026-10-27``, from the
      VS Code sources; the Windows default folder was verified in
      ``FI-2026-09-13``. **To confirm:** the path by a run on macOS.
      When the folder holds no live entry, the client reads the registries of
      the fallback folders in order (``REQ_COM_AGENTHOST`` AC-6): a VS Code
      Server keeps its registry in the user data folder of the desktop product,
      not below its own server data folder, and the storage folder of the
      extension points to the latter (``FI-2026-11-18``). The extension passes
      ``fallbackUserDataDirs`` as an argument (``DES_COM_CLIENTMODULE``).
   2. Keep the entries that can be read, have ``schemaVersion`` 2, ``type``
      ``editor`` or ``standalone``, an endpoint of type ``socket`` (path) or
      ``tcp`` (host and port) and a pid that answers ``process.kill(pid, 0)``.
      A pid that answers is no proof of a live Agent
      Host: the registry keeps the entries of ended hosts, and a pid can be
      reused (on 2026-10-27 pid 6544 of an old entry belonged to
      ``conhost.exe``). A VS Code Server starts a ``standalone`` host with a
      ``tcp`` endpoint on ``127.0.0.1`` (``FI-2026-11-18``). An ``editor`` entry
      is preferred to a ``standalone`` one.
   3. Several entries can remain. Try them from the most recently written to the
      oldest until one connects, ``editor`` entries first.
   4. Connect to the endpoint of the entry with its connection token (a
      WebSocket over the pipe or socket, or over ``ws://host:port/?tkn=<token>``
      for ``tcp``) and send ``initialize``. The client
      offers the protocol version of the entry, ``1.0.0`` and ``0.9.0``, and
      logs a warning when the negotiated version differs from the one in the
      entry. It subscribes to the root state ``ahp-root://`` with the request,
      because that is the only way to obtain the list of agents. The connection
      token in the registry is the authentication; the client does not leave
      the process of the extension host.

   **Retry:** The Agent Host starts lazily, when a window of the VS Code
   instance first asks for it, and publishes its entry only after it listens
   (``FI-2026-10-27``). When no entry connects, the client waits and repeats
   steps 1 to 4 with a growing interval from one to eight seconds. It does not
   give up: it goes on at the longest interval until the host is there or the
   client is disposed. A chat that the User opens later therefore finds a
   connected client (``REQ_COM_AGENTHOST`` AC-4). The values are those of the
   first implementation, not measured. Only the first failure and each change
   of the reason are logged, not every attempt. **To confirm:** that the host
   starts without the User opening a chat; in the first run it was already
   running.

   **Restart:** The Agent Host ends only when VS Code ends, but VS Code restarts
   it after a failure, up to five times. Each restart is a new process with a
   new entry. When the connection to the host is lost, the client repeats
   steps 1 to 4 (``REQ_COM_AGENTHOST`` AC-5). **To confirm:** a restart against
   the real host.

   **Keepalive and liveness (K164; verified in VS Code 1.150.0 ``agentHostMain.js``):**
   Agent Host 1.150.0's ``ProtocolServer`` enforces a 30 s client-liveness
   timeout (``[ProtocolServer] Client liveness: no data from <clientId> for
   30000ms; closing transport``), resetting its timer on ``onDidReceiveData``
   and ``onMessage`` (``recordInboundTraffic()``). It also sends reverse
   JSON-RPC ``ping`` requests (``method: "ping"``, with ``id``) and explicitly
   handles client-to-server ``ping`` by answering ``{ jsonrpc: "2.0", id,
   result: null }``. Accordingly, ``AhpConnection`` (``connection.ts``):

   * answers host reverse ``ping`` requests with ``{ jsonrpc: "2.0", id,
     result: null }`` instead of ``-32601``;
   * sends a JSON-RPC ``ping`` request (``params: {}``) whenever no outbound
     frame was sent for ``keepaliveIntervalMs`` (default ``10 000`` ms; ``0``
     disables in isolated tests);
   * fails and terminates the transport if no reply/inbound frame arrives within
     ``keepaliveTimeoutMs`` (default ``15 000`` ms), avoiding Windows
     named-pipe hangs (38 s until ``write EPIPE``);
   * clears keepalive timers in ``finish()`` and ``close()``.

   **Stable per-instance ``clientId`` across reconnects (K164):**
   ``ProtocolServer._clients`` keys clients by ``clientId`` and places a
   disconnected client into ``grace`` state so reconnects with the same
   ``clientId`` resume cleanly. ``AhpClient`` (``client.ts``) generates one
   ``clientId = 'jarvis-core-' + randomUUID()`` per client instance (overridable
   via ``AhpClientOptions.clientId`` for tests) and reuses it across every
   reconnect of that window, instead of generating a new UUID inside
   ``record()``. Two VS Code windows opening the same workspace still receive
   distinct ``clientId`` values, preserving multi-window isolation.

   **Recording (``REQ_COM_AGENTHOST`` AC-2 and AC-3):** After ``initialize``
   the client logs, at level info:

   * the negotiated protocol version;
   * the identity of the host from the root state, ``_meta.hostBuild`` (version
     and quality). This host sends no ``serverInfo``;
   * the announcements of the host that ``initialize`` carries beside the agent
     list: the flags in ``_meta``, ``telemetry``, ``automations``,
     ``completionTriggerCharacters``, ``terminalCommandPrefix`` and
     ``defaultDirectory``. The result has no single ``capabilities`` field;
   * one line per agent of the root state: provider, name, number of models,
     protected resources and the ``capabilities`` of that agent. These are what
     the requirement calls the capabilities of the Agent Host:
     ``multipleChats`` (with ``fork`` and ``sideChat``) and
     ``multipleWorkingDirectories``;
   * the sessions, from all pages of ``listSessions`` (the list is paginated):
     URI, provider (the ``provider`` field of the summary, not derived from the
     URI scheme: sessions with the scheme ``ahp-session`` and the provider
     ``copilotcli`` exist beside ``copilotcli:`` sessions) and title. The
     summary offers more fields,
     such as status, modification time, working directories and changes; the
     specification does not require them.

   The token is never logged. The client only reads and creates nothing.

   **Authentication:** Each agent announces protected resources. The client
   logs ``auth/required`` at warn level and does not answer it. **Open:**
   whether sessions need authentication for later steps; the Architect decides
   with the User when creating chats is specified.

   **Open:** The chats of a session are not recorded in this step. The agents
   announce ``multipleChats``; whether a session shows several chats is a probe
   for Research (``FI-2026-10-26``). The result decides whether a requirement
   for chats is added.

.. design:: Jarvis AHP Client Logging
   :id: DES_COM_LOGGING
   :status: approved
   :details: REQ_COM_LOG
   :links: DES_COM_CLIENTMODULE

   **Description:**
   The module writes every entry through the ``log`` function it receives
   (``DES_COM_CLIENTMODULE``). The extension passes a function that writes to
   the Jarvis output channel with the module tag ``AHP``, as the other modules
   do (``US_DEV_LOGGING``). The entries with this tag are the section "Jarvis
   AHP Client" of the log (``REQ_COM_LOG`` AC-3).

   **Entries:** Start and end of the client, each connection to the Agent Host,
   each loss of that connection, each change of the reason why no connection is
   possible and the information of ``DES_COM_AHPDISCOVERY`` Recording.
   Severity and timestamp come from the output channel (``REQ_COM_LOG`` AC-1
   and AC-2).

.. design:: Message Tools of the Jarvis AHP Client
   :id: DES_COM_TOOLS
   :status: implemented
   :details: REQ_COM_CAPABILITY; REQ_ACTOR_ADDRESS; REQ_MSG_WSREGISTRY
   :links: US_COM_SENDER; US_COM_FIND; US_COM_SEND; DES_COM_CLIENTMODULE; DES_COM_INBOX; DES_COM_BINDING; DES_ACTOR_ADDRESS; DES_MSG_WSREGISTRY; DES_MSG_AUDITLOG

   **Description:**
   The client publishes three tools to the sessions of the Actors of its
   workspace. The Agent Host offers them to the model as tools of a client
   (``session/activeClientSet``, ``FI-2026-10-27-ahp-message-path-spike``).

   **Names:** ``jarvis_sendMessage``, ``jarvis_listActors`` and
   ``jarvis_createActorSession`` (the pull/receive tool was removed in K171;
   direct framed delivery is the sole delivery path). The first two keep the
   names of the old API, with the new function described below (User,
   2026-10-28: the prefix ``jarvis_`` keeps them apart from the native
   ``send_message``, and existing instructions and skills keep working with
   fewer changes). The old family is replaced in the same step: the extension no
   longer registers tools of these names itself (``jarvis_sendMessage``,
   ``jarvis_listActors``), and the deprecated stubs
   (``jarvis_readMessage``, ``jarvis_sendToSession``) and
   ``jarvis_listChatSessions`` and ``jarvis_injectPrompt`` are removed. Only one
   publisher per name remains in a window. A name that two clients publish has
   already broken turns of the Copilot harness (the ``task`` tool of PIM). The
   installed Jarvis version 0.31.1 declares the same three names as extension
   tools. The User holds that this does not collide, because that version
   passes them only as tools of its own window and does not use the Agent Host;
   the Developer saw no problem in the exchange between sessions in the
   development host, and no run with a second window that still has the old
   version has been made (User, 2026-10-28).

   **Publication (K192+K193, lazy + in-use):** Because
   ``session/activeClientSet`` triggers ``restoreSession(.., "action")`` /
   ``SDK resumeSession`` on any unloaded session (VS Code 1.150
   ``agentHostMain.js`` L1758, verified live), Jarvis **never** publishes tools
   eagerly to all existing idle Actor sessions on startup, reconnect,
   ``onSessionsChanged``, or ``actorScanner.onDidScan``. Instead,
   ``ensurePublished(session)`` runs **only** when:

   1. Jarvis creates a session (``createSession`` with ``activeClient``),
   2. Jarvis opens or ensures an Actor chat (``openActorChat`` /
      ``ensureActorChat``),
   3. Jarvis delivers a message to an Actor (``deliverMessages``),
   4. An Actor chat tab is open in ``vscode.window.tabGroups.all`` (matched by
      defensively checked ``vscode.TabInputChat`` and tab ``label`` equaling
      the Actor name, or a unique ``…``-truncated prefix, to that Actor's
      newest non-archived chat of ``name + workingFolder`` — never restoring an
      archived chat; VS Code 1.150 exposes no URI on chat tabs),
   5. An enabled automation (heartbeat/reminder) is within two minutes of its
      ``runAt`` (skipping already-finished runs), or
   6. An Actor session is already ``working`` or ``waiting`` on connect
      (already loaded in the host, so no ``SDK resumeSession``).

   The in-use check for (4)–(6) runs on connect, on
   ``vscode.window.tabGroups.onDidChangeTabs``, on Actor scans, and once a
   minute, publishing at most once per connection. Idle, closed Actor sessions
   receive neither ``subscribe`` nor ``session/activeClientSet`` on cold start
   or Agent Host restart. When ``ensurePublished`` runs for an in-use Actor
   chat, it also runs the best-effort check-then-set ``chat/draftChanged``
   picker sync of ``DES_COM_INJECT`` (never on unloaded idle sessions).

   **Mismatched ``clientId`` diagnostics (K164):** When ``chat/toolCallStart``
   arrives for a Jarvis tool name whose ``contributor.clientId`` differs from
   the active ``link.clientId``, the message path continues to ignore the
   foreign call (never executes another client's call) and logs a single
   rate-limited ``warn`` per ``(chat, toolName, foreignClientId)`` tuple (reset
   on ``attach()``) noting whether it may belong to a pre-reconnect session or
   another VS Code window. The model of a session that is
   open in the Agents window saw the tool and called it (User run in the session
   "Research spike W-B", 2026-10-28).

   **Tools:**

   * ``jarvis_sendMessage`` with ``session`` (a single recipient Actor address
     or a non-empty array of recipient Actor addresses, each a local or
     cross-workspace address of ``DES_ACTOR_ADDRESS``) and ``text``. The input
     schema keeps ``required: ['session', 'text']`` and
     ``properties: ['session', 'text']``, with ``session`` defined as
     ``anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' },
     minItems: 1 }]`` so single-recipient calls stay unchanged. The tool
     description names a single recipient as the normal case for a HANDOFF or
     CONSULT and the array for identical notes and pings that several Actors
     need.
     The sender is the Actor whose session made the call
     (``DES_COM_BINDING``); the model does not name it, and the old parameter
     ``senderSession`` no longer exists. A call from a chat that is no Actor chat
     fails with that message. Self-sending is allowed in both single- and
     multi-recipient calls (User, 2026-12-05).
     **Validation (all-or-nothing before any write):** ``text`` must be a
     non-empty, non-blank string, and ``session`` must be either a non-empty,
     non-blank string or a non-empty array whose elements are all non-empty,
     non-blank strings. Each recipient entry is validated in input order before
     any inbox write occurs. For a local entry (no ``:``), the recipient is
     ``resolveAddress(entry, <worktree of the caller>)``. If that lookup returns
     ``unknown`` and the call has not yet rescanned locally, the handler calls
     ``await deps.scanner.rescan()`` once (shared across a multi-recipient call)
     and retries ``resolveAddress`` once; an ``unknown`` result after that
     single retry, or an ``ambiguous`` / invalid-address result, fails without
     any further rescan. For a cross-workspace entry
     (``<actorPart>:<workspace>``): resolve ``<workspace>`` via
     ``DES_MSG_WSREGISTRY`` (unknown or ambiguous workspace fails with
     known/disambiguated workspace ids); verify the calling workspace is
     registered (``self()`` present); validate ``<actorPart>`` against a
     read-only scan of the target workspace's ``actorsFolder`` (using
     ``from = undefined`` so bare ``actor`` and ``actor@`` both target the
     remote root, and ``actor@worktree`` targets that remote worktree; within
     one call, scans may be cached per ``target.entry.id``). Each resolved
     recipient carries a canonical deduplication key
     ``(workspaceId, targetCanonicalAddress)`` — using
     ``self?.id ?? '<local>'`` for local entries and ``target.entry.id`` for
     cross-workspace entries. If two entries resolve to the same canonical key
     (including bare vs explicit ``name@`` or ``name@worktree``, workspace name
     vs id, or local vs own-workspace token), the call aborts before any write
     with ``isError: true`` naming the duplicate canonical address and offending
     inputs.
     **Publication (per validated recipient in input order):** After all entries
     validate, each recipient is written independently. A local recipient is
     written atomically into the local ``inbox/`` (``DES_MSG_QUEUESTORE``). A
     cross-workspace recipient is written atomically into the target
     workspace's ``inbox/`` with ``destination`` = target canonical address and
     ``sender`` = ``<caller.address>:<sourceWorkspaceToken>`` (basename if
     unique across registered workspaces, else ``id``). After that write
     succeeds, when the target workspace is not the calling workspace itself
     (``target.entry.id !== self.id``) and ``jarvis.messages.logging`` is
     ``true``, the handler also writes one outgoing entry into the sending
     workspace's ``archive/`` via ``archiveMessage`` (``DES_MSG_QUEUESTORE``,
     ``DES_MSG_AUDITLOG``) with ``sender`` = ``caller.address``,
     ``destination`` = ``<targetCanonicalAddress>:<targetWorkspaceToken>``, and
     the same ``text`` and ``timestamp`` as the message published to the target
     ``inbox/`` (including when the target workspace is offline). If that
     local ``archiveMessage`` call throws after the target ``inbox/`` write has
     succeeded, the handler catches the error, logs it, and records a non-error
     outcome for that recipient that preserves the online or offline queued
     wording and separately notes that the outgoing message could not be
     archived locally (never failing an already-queued send). Addressing
     the sender's own workspace via its workspace token does not write an
     archive entry on send because the message is archived once on receipt. If
     the target workspace is offline, that recipient's queued line states
     explicitly that the message is queued and the workspace appears offline
     (never reporting delivery to the Actor). If an inbox write fails after
     validation has passed (a local ``appendMessage`` throws, or a
     cross-workspace ``appendMessage`` returns ``undefined`` or throws), the
     handler catches the error, logs metadata and the failure reason (never
     message text), records a failed line naming the target address and reason
     (without archiving), and continues to the remaining validated recipients.
     Whenever at least one local message was queued, ``changed()`` is called
     once. Per-recipient outcome lines are joined with ``\n`` (so a single
     recipient produces the exact single line as before); the tool returns
     ``isError: true`` if and only if at least one recipient's inbox write
     failed.
   * ``jarvis_listActors`` with optional ``workspace`` (string) and optional
     ``includeYaml`` (boolean). When
     ``workspace`` is omitted, after argument validation passes it calls
     ``await deps.scanner.rescan()`` (matching the remote ``workspace`` path)
     and then returns the local workspace's Actors
     (``{ actors }``, each ``name`` in ``relativeAddress`` form) and, when other
     registered workspaces exist, a ``workspaces`` array
     (``{ name, id, online }``). With ``includeYaml: true`` each entry of
     ``actors`` also has ``yaml``, the unparsed text of the file ``ActorEntry.id``
     (``actor.yaml``) read from disk at the time of the call, not from the scan
     cache, so comments and every extra property are kept; when that read fails
     the entry has ``yamlError`` (a short reason without the file path) instead
     of ``yaml`` and the other entries are unaffected. With ``includeYaml``
     omitted or ``false`` the entries have only ``name`` and ``summary``. The
     value must be a boolean (any other value, ``null`` included, fails with
     ``isError: true`` naming ``includeYaml``), and ``includeYaml: true`` together
     with ``workspace`` fails with ``isError: true`` stating that the content of
     ``actor.yaml`` is available for the local workspace only; both checks run
     with the unexpected-key check, before any scan or file read. The
     description of the tool says that ``includeYaml`` returns the full
     ``actor.yaml`` of each local Actor and should be used only when more than
     name and summary is needed. When ``workspace`` is given, it resolves that
     workspace via ``DES_MSG_WSREGISTRY``, performs a read-only scan of its
     ``actorsFolder``, and returns ``{ workspace, online, actors }`` with each
     Actor's ``name`` formatted as ``<canonical>:<workspaceToken>`` so it can be
     passed unchanged as ``session`` to ``jarvis_sendMessage``.
   * ``jarvis_createActorSession`` with ``actor``, a local address resolved like
     ``session`` of ``jarvis_sendMessage`` (including the same single
     ``await deps.scanner.rescan()`` and retry when the lookup returns
     ``unknown``). Passing a cross-workspace address
     (containing ``:``) fails with an error explaining that sessions can only be
     created in the local workspace. Otherwise it finds or creates the chat of
     that Actor (``DES_COM_BINDING``) and returns its session address.

   **Strict input validation (all three tools):** Every message tool declares
   ``additionalProperties: false`` in its ``inputSchema``, and its handler
   rejects any own enumerable key outside its declared properties
   (``jarvis_sendMessage``: ``session``, ``text``; ``jarvis_listActors``:
   ``workspace``, ``includeYaml``; ``jarvis_createActorSession``: ``actor``)
   before performing any side effect (``appendMessage``, ``archiveMessage``,
   ``ensureChat``, ``scanActors``, or ``changed``). The error returns
   ``isError: true``, names the unexpected key(s), and states the accepted
   parameter(s). Rejecting unexpected keys on ``jarvis_sendMessage`` (including
   ``sender``, ``senderSession``, or ``from``) strengthens ``US_COM_SENDER``
   AC-1 by refusing spoofed or hallucinated inputs outright rather than
   silently ignoring them.

   **Caller:** The client reads the calling chat from the envelope channel of
   the actions ``chat/toolCallStart`` and ``chat/toolCallReady``, or from
   ``inputNeededSet`` of kind ``toolClientExecution``, and maps it to the session
   through the session state it has subscribed to (``FI-2026-10-28``). The host
   writes these fields; a model that was told to claim another sender could
   change only the input of the tool. The Actor is the one whose name equals the
   title of that session and whose working folder is the working folder of that
   session (``DES_COM_BINDING``, ``DES_ACTOR_ADDRESS`` Caller); the session
   state that the client has subscribed to delivers the working directory. A tool never takes a sender or
   an inbox name from its input. In the run of the User in the Agents window the client
   named the calling session correctly, while the model had been told to claim
   to be the Architect.

   **Approval:** The client confirms a call of its own tools itself
   (``chat/toolCallConfirmed`` with ``approved`` true and ``confirmed``
   ``setting``), because the editor offers no approval for a tool of another
   client: without the setting that allows all tools, the call would wait for
   ever (User, 2026-10-28, run in the development host). What reaches an Actor
   stays under control of the User through the delivery announcement, automatic
   or manual per Actor (``US_COM_DELIVERY``, ``REQ_COM_CAPABILITY`` AC-4). The
   client confirms only calls that the host addresses to this client.

   **Running a call:** A call runs when ``toolCallReady`` carries ``confirmed``,
   or after the client has confirmed it itself, or when the host raises
   ``inputNeededSet`` of kind ``toolClientExecution`` for this client. Each call
   is answered exactly once, also when the host raises ``inputNeededSet``
   after the confirmation. Subscriptions to one channel are made one after the
   other, because a second ``subscribe`` to a channel that is still waiting
   makes the host cancel the first. Known limit: the Agent Host keeps the tools of
   a client listed for about 33 seconds after it has disconnected, and a call in
   that time waits for a client that is gone (not tested).

   **Log:** Each tool call is logged at info level, and a call that is addressed
   to another client is logged as a warning with the client id of that client.
   Only metadata is logged (``DES_COM_LOGGING``).

   **When tools are published:** At each connection and after each scan of the
   Actors (every two minutes by default). A chat that the User renames to an
   Actor name later gets the tools at the next scan.

   **Acceptance Criteria:**

   * AC-1: The recipient of ``jarvis_sendMessage`` and the Actor of
     ``jarvis_createActorSession`` are resolved with ``resolveAddress`` from the
     location of the caller; a bare name never reaches an Actor of another
     location.
   * AC-2: The ``sender`` in direct delivery preambles and the ``name``
     of each entry of ``jarvis_listActors`` are in the return form of
     ``relativeAddress`` for the caller (worktree Actors as ``name@worktree``;
     root Actors as ``name@`` from a worktree and bare ``name`` from the root),
     and each can be used unchanged as ``session``.
   * AC-3: A call from a chat that ``actorOfChat`` does not match to exactly one
     Actor fails as a call from a chat that is no Actor chat.
   * AC-4: In a workspace without worktree Actors the results equal those of
     before this change.
   * AC-5: ``jarvis_sendMessage`` keeps ``required: ['session', 'text']`` and
     ``properties: ['session', 'text']``, with ``session`` accepting a single
     non-empty string or a non-empty array of non-empty strings (``anyOf``);
     single-string calls behave identically to before, and self-sending is
     allowed in both forms.
   * AC-6: For an array ``session``, all entries are validated and deduplicated
     by canonical ``(workspaceId, actorAddress)`` before any inbox write; any
     blank, malformed, unknown, ambiguous, or duplicate entry aborts the entire
     call with ``isError: true`` naming the offending or duplicate address and
     writes nothing.
   * AC-7: After validation passes, each recipient is written independently in
     input order; a successful call returns one line per recipient naming the
     target address and any offline or local-archive warning, while any
     post-validation inbox write failure continues to remaining recipients,
     calls ``changed()`` if any local write succeeded, and returns
     ``isError: true`` with one line per recipient showing which succeeded and
     which failed.
   * AC-8: The description of ``jarvis_sendMessage`` names a single recipient as
     the normal case for a HANDOFF or CONSULT and the array for identical notes
     and pings needed by several Actors.
   * AC-9: Every message tool's ``inputSchema`` sets
     ``additionalProperties: false``, and every handler rejects any own
     enumerable key outside its declared properties (``jarvis_sendMessage``:
     ``session``, ``text``; ``jarvis_listActors``: ``workspace``,
     ``includeYaml``; ``jarvis_createActorSession``: ``actor``) with
     ``isError: true`` naming the unexpected key(s) and allowed parameter(s),
     before performing any inbox write, archive write, or chat creation.
   * AC-10: The removed pull/receive tool (K171) is no longer registered by
     ``createActorMessageTools`` or published to Actor chats; calling
     ``jarvis_sendMessage`` with spoofed sender keys (``sender``,
     ``senderSession``, ``from``) or other unexpected keys fails with
     ``isError: true`` without queuing any message (``US_COM_SENDER`` AC-1).
   * AC-11: ``jarvis_listActors`` with ``includeYaml: true`` returns for every
     local Actor ``name``, ``summary`` and ``yaml`` equal to the current text of
     its ``actor.yaml`` (a change made after the last scan is visible); with
     ``includeYaml`` omitted or ``false`` the result is byte-identical to the
     result without the parameter, ``workspaces`` included.
   * AC-12: An Actor whose ``actor.yaml`` cannot be read at the call gets
     ``yamlError`` and no ``yaml``, every other entry keeps its ``yaml``, and the
     call is not an error.
   * AC-13: ``includeYaml`` of any non-boolean value, and ``includeYaml: true``
     with ``workspace``, each return ``isError: true`` naming ``includeYaml``
     without a workspace scan or file read; ``workspace`` alone, or with
     ``includeYaml: false``, returns ``{ workspace, online, actors }`` with
     name and summary only.

.. design:: Inbox and Direct Batch Delivery
   :id: DES_COM_INBOX
   :status: implemented
   :details: REQ_COM_NOTIFY; REQ_COM_CAPABILITY; REQ_ACTOR_ADDRESS; REQ_MSG_QUEUE
   :links: DES_ACTOR_ADDRESS; US_COM_DELIVERY; DES_COM_TOOLS; DES_COM_INJECT; DES_COM_CLIENTMODULE; DES_MSG_QUEUESTORE

   **Description:**
   The inbox is the directory ``<workspace>/.jarvis/messages/inbox/`` holding
   one JSON file per pending message (``DES_MSG_QUEUESTORE``):
   ``destination``, ``sender``, ``text``, ``timestamp``, ``notified``, and
   optional ``batchId`` (inbox-only, written alongside ``notified: true`` once
   the Agent Host confirms a queued batch).
   ``destination`` holds the canonical address of an Actor in this workspace
   (``DES_ACTOR_ADDRESS``); ``sender`` holds either a local canonical address,
   a qualified cross-workspace address (``<actor>[@<worktree>]:<workspace>``),
   or a component name. Automatic delivery is opt-out: every discovered
   addressable Actor is active unless listed in
   ``<workspace>/.jarvis/messages/delivery-paused.json``
   (``DES_MSG_AUTODELIVER_STORE``).

   **Direct Batch Delivery:**

   1. The extension watches ``<workspace>/.jarvis/messages/inbox/*.json`` (for
      create/change/delete events, reloading the Messages view and triggering
      ``runAuto`` on arrival) and runs an initial check once connected so
      messages queued while the workspace was closed are delivered on startup.
      For each discovered addressable Actor whose canonical address is NOT in
      ``delivery-paused.json`` and that has at least one message whose
      ``notified`` is not set, or at least one stamped message (``notified``
      with ``batchId``; the batch may have stalled, step 7), the extension asks
      the client to deliver waiting messages to that Actor's chat. The automatic sweep MUST re-check whether
      the next Actor is currently eligible (not paused in
      ``delivery-paused.json``) immediately before delivering to it, so pausing
      Actor B while Actor A's delivery is in flight prevents B from receiving
      automatic delivery or being marked ``notified``. The User can ask for the
      same delivery for any Actor by hand (the manual send action of the
      Messages view, which ignores ``notified`` and does not change paused
      state).
   2. When the Actor has no chat, the client creates it first
      (``DES_COM_BINDING`` Creating the chat). Messages are delivered only
      after the start-up instruction and the name were handed over
      (``REQ_COM_NOTIFY`` AC-5).
   3. Each message is formatted with the preamble
      ``[Jarvis Message | from: <sender> | <timestamp>]`` on the first line
      followed by ``\n<text>``, where ``<sender>`` is
      ``relativeAddress(message.sender, <worktree of the receiving Actor>)``
      (preserving cross-workspace ``sender:workspace`` and component names such as
      ``Resource``) and ``<timestamp>`` is ``message.timestamp`` (ISO 8601 UTC).
      Multiple messages in a batch are ordered oldest first (FIFO) and joined by
      ``\n\n`` (``REQ_COM_NOTIFY`` AC-1, AC-2).
   4. ``Announcer`` passes the Actor's waiting messages (all pending ``inbox/``
      messages for that Actor, plus the subset that are newly eligible when
      ``onlyNew`` is ``true``) to ``MessagePath.deliverMessages``
      (``DES_COM_INJECT``):

      * In ``queued`` mode: if the chat already has a tracked waiting batch in
        ``state.queuedMessages``, ``MessagePath`` updates that batch in place
        with all currently waiting ``inbox/`` messages for that Actor;
        otherwise it dispatches a fresh batch carrying the newly eligible
        messages (or all pending messages on manual delivery). Committed batch
        membership is promoted only on confirmed host echo (never overwritten
        before acceptance; ``DES_COM_INJECT``). After confirmed acceptance, the
        delivered message IDs remain in ``inbox/`` and are marked
        ``notified: true`` with their confirmed ``batchId`` via
        ``markNotified(messagesDir, ids, batchId)`` (``DES_MSG_QUEUESTORE``) so
        ``runAuto`` does not re-dispatch unchanged messages while ``inbox/``
        remains truthful and preserves exact committed batch membership across
        reconnects and restarts. When ``chat/turnStarted`` arrives with
        ``queuedMessageId === batchId``, ``MessagePath`` resolves the committed
        message IDs (from in-memory ``pendingBatches`` or, after a restart, from
        ``inbox/`` files stamped with ``batchId`` via ``lookupBatchIds``) and
        invokes its consume callback, which calls
        ``consumeMessages(messagesDir, committedIds, logging)``
        (``DES_MSG_QUEUESTORE``) to move those messages to ``archive/`` (or
        unlink when ``jarvis.messages.logging`` is ``false``) and notifies the
        Messages view (``changed()``). When a confirmed batch starts while
        Jarvis is unsubscribed (warm reconnect or cold restart), ``MessagePath``
        reconciles stamped ``inbox/`` records against ``state.activeTurn`` and
        ``state.turns`` both inside ``track(session)`` (when a session is
        subscribed lazily on open, delivery, or an open Actor tab, without
        creating any chat) and inside ``deliverMessages``
        before dispatching (including manual delivery): messages whose
        ``batchId`` is absent from ``state.queuedMessages`` and whose exact
        framed block appears in a started turn are retired via
        ``consumeMessages`` and excluded from delivery (never replayed, and
        ``Announcer`` skips ``markNotified`` when zero messages remain to
        deliver), whereas messages absent from both ``state.queuedMessages`` and
        started turns remain in ``inbox/`` so undelivered records stay
        recoverable (``DES_COM_INJECT``). If a waiting batch starts before an
        in-place update is applied, ``MessagePath`` archives only the prior
        committed IDs, removes the stale queued entry via
        ``chat/pendingMessageRemoved``, and delivers only the remaining
        undelivered messages under a fresh UUID (``DES_COM_INJECT``).
      * In ``steering`` mode: ``MessagePath`` dispatches the newly eligible
        messages (or all pending messages on manual delivery) with a fresh UUID
        and ``kind: 'steering'`` without queue batching, requiring confirmed
        host echo acceptance (``DES_COM_INJECT``). Only after confirmed
        acceptance are those message IDs consumed via
        ``consumeMessages(messagesDir, ids, logging)`` (idempotent if
        ``chat/turnStarted`` also fired on an idle chat) and ``changed()`` is
        called; a rejection or acknowledgement timeout throws without archiving
        or marking ``notified``.
   5. An Actor listed in ``delivery-paused.json`` gets no automatic delivery,
      no chat creation, and no ``notified: true`` flag unless the User asks for
      manual delivery (``REQ_COM_NOTIFY`` AC-3). Its messages wait in ``inbox/``
      until the User triggers manual delivery or automatic delivery is
      resumed.
   6. If the User deletes a message
      from ``inbox/`` while a batch is waiting, ``consumeMessages`` safely skips
      already-missing IDs.
   7. **Stalled-batch recovery (``REQ_COM_NOTIFY`` AC-9):** ``Announcer.runAuto``
      passes the unnotified messages as ``messages`` (possibly empty) and every
      pending message as ``allPending``, and runs ``deliverMessages`` for an
      Actor whose pending messages include a stamped one. When ``messages`` is
      empty and nothing needs recovery, ``deliverMessages`` dispatches nothing
      and returns ``{ ...chat, batchId: '', messageIds: [] }``, so a live
      waiting batch is never rewritten and ``markNotified`` is skipped. Manual
      delivery keeps ignoring ``notified`` and applies the same recovery without
      the grace period. ``MessagePath`` decides what is stalled or orphaned
      (``DES_COM_INJECT`` step 9).

   **No connection:** While the client has no connection to the Agent Host, for
   example in a remote window that finds no host, or before the host has
   started, nothing is delivered and no chat is created. The messages stay in
   the inbox and are delivered after the connection (the old chat UI path is
   removed, User, 2026-10-28).

   **Bundled Actor Instructions:** The product instruction assets
   ``packages/core/assets/instructions/jarvis-actor.kernel.instructions.md`` and
   ``packages/core/assets/instructions/jarvis-actor.resources.instructions.md``
   state that incoming Actor messages (including ``Resource`` wake-up messages)
   are delivered directly into the chat with the
   ``[Jarvis Message | from: <sender> | <timestamp>]`` preamble.
   Manual Pause/Play stays strictly under human control in the Messages view
   (K171; no pull/receive tool is registered).

   **Record:** The history of ``REQ_COM_RECORD`` uses ``archive/`` populated on
   receipt/consumption when ``jarvis.messages.logging`` is ``true``
   (``DES_MSG_AUDITLOG``).

.. design:: Writing Into an Actor Chat
   :id: DES_COM_INJECT
   :status: implemented
   :details: REQ_COM_INJECT; REQ_COM_NOTIFY; REQ_COM_CHATNAME
   :links: DES_COM_CLIENTMODULE

   **Description:**
   One private function of the client, ``queue()``, writes text into a chat in
   the voice of the User. Only the creation of an Actor chat (the start-up
   instruction) and direct message delivery call it. It is not a tool, a command
   or a setting, and nothing outside the module may inject arbitrary unframed
   text (``REQ_COM_INJECT`` AC-2).

   **Callers and texts:** There are two callers, each with Jarvis-defined
   framing:

   * Creating the chat of an Actor: the start-up instruction, built as today
     (``DES_ACTOR_INITPROMPT``), always dispatched with ``kind: 'queued'`` and
     a fresh UUID.
   * Direct message delivery (``DES_COM_INBOX``): one or more queued inbox
     messages formatted with the preamble
     ``[Jarvis Message | from: <sender> | <timestamp>]\n<text>`` joined by
     ``\n\n`` in oldest-first order (prefix constant ``[Jarvis Message | from:``).

   The name of the chat is set by the client directly with
   ``session/titleChanged``, not by text. Typing ``/rename`` into the chat also
   works, because the host executes it; it is the fallback, but it takes a turn
   and a place in the queue.

   **Agent:** Each message that the function hands over carries ``message.agent``
   with the address of the agent file of the Actor. The host does not keep the
   agent for later messages, so the start-up instruction and every message
   delivery carry it (``FI-2026-10-28``). The address comes from the
   ``customizations`` of the session, which list the agent files of its working
   folder about three seconds after the session was created; the client waits up
   to eight seconds for it. The host lists an agent file only when its
   frontmatter has a ``description``; for a file without one the address is
   accepted and the model ignores the agent. When the agent of the Actor is not
   listed, the function writes the text without an agent and logs a warning that
   names the Actor and the missing ``description``. **Open:** Whether the
   function fails instead. The User decides. The text of a scheduled automation
   is a third path that does not go through ``queue()``; it attaches the same
   address in ``DES_COM_AUTOMATIONS`` (``REQ_COM_INJECT`` AC-3).

   **Picker sync (K196/K198, ``chat/draftChanged``):** In VS Code 1.150,
   ``_sendTurnMessage`` guards ``model`` but calls ``changeAgent(chat, a.agent)``
   unconditionally — any turn without ``message.agent`` (UI typing while the
   picker reads ``Agent``, ``/compact``, or a host-run automation without an
   agent) wipes ``chats_v2.provider_data.agent`` — and the picker UI reads
   ``chat.draft.agent.uri`` (``_reconcileDraftAgent``), not
   ``provider_data.agent``. In ``0.45.2`` (K196), VS Code UI also sent a
   foreign ``chat/draftChanged`` without ``agent`` seconds after opening a chat
   via the ACTORS tree, outside the short ``draftSyncs`` echo window. To keep
   the picker aligned without touching idle unloaded chats (preserving
   K192+K193), ``MessagePath`` keeps the sync private inside
   ``messagePath.ts``:

   * **Guarded in-use chats & initial check:** ``syncDraftAgent(session)`` runs
     on ``findOrCreate`` (chat creation, ``ensure``, deliveries, announcements),
     ``ensurePublished`` (first publish of an in-use chat), and
     ``publishToSession`` (tree open of an existing chat) — never inside
     ``track(session)`` (avoiding re-entrancy and surviving re-tracking). When
     it resolves the Actor's expected agent URI from ``customizations``, it
     records that URI in a per-chat guard map (cleared on ``forget(session)``
     and ``detach()``).
   * **Single check-then-set write:** ``syncDraftAgent`` snapshots the default
     chat channel, compares ``state.draft?.agent?.uri`` against the resolved
     URI using normalized ``file:`` URI comparison (``folderKey``, handling
     ``%3A``, ``%40``, and drive-letter casing; no-op with ``info`` log if
     equal), and otherwise sends ``chat/draftChanged`` once with
     ``{ ...(state.draft ?? { text: '', origin: { kind: 'user' } }), agent: { uri } }``
     (preserving ``text``, ``origin``, ``model`` and matching VS Code 1.150's
     empty-draft fallback).
   * **Unified event-driven foreign-wipe guard (K198):** In
     ``handleNotification`` for ``chat/draftChanged`` on guarded (in-use)
     Actor chats only, ignore own echoes
     (``env.origin?.clientId === link.clientId``) and rejections
     (``Boolean(env.rejectionReason)``). Write back
     ``{ ...(a.draft ?? { text: '', origin: { kind: 'user' } }), agent: { uri } }``
     and log ``info`` whenever the draft's agent does not match the guarded URI
     (strict ``always`` rule — including if the UI or User temporarily cleared
     or switched it) **or** an own draft write for that chat is still
     unacknowledged (replaces the separate K196 ``draftSyncs`` repair loop,
     since a foreign edit arriving before our echo may have been overwritten by
     our write). Guard against ping-pong with a per-chat cap (e.g., max 5
     restores in a rolling 60 s window; on breach, stop restoring for that chat
     and log ``warn``).

   Failures log a ``warn`` and never fail chat creation, opening, delivery, or
   tool publishing. Never dispatch ``chat/draftChanged`` eagerly on unloaded
   idle sessions, and clear per-chat guard state on ``forget(session)`` and
   ``detach()``.

   **Description of the agent file:** It is the summary of the Actor, and the
   Actor name when the summary is empty, because the host lists only agent
   files with a non-empty description (``REQ_COM_CHATNAME`` AC-5,
   ``DES_ACTOR_WHOAMI`` step 5).

   **Delivery, In-Place Batching & Turn-Start Archiving:** ``queue()`` hands the
   text to the Agent Host with ``chat/pendingMessageSet`` and a client-supplied
   UUID ``id`` (either a fresh UUID or an active waiting ``batchId``). It never
   uses ``turnStarted`` on an existing chat, because that replaces the running
   turn and removes it from the history (``REQ_COM_NOTIFY`` AC-4). Verified live
   against VS Code 1.150 / Agent Host protocol 1.2.0 / ``copilotcli``
   (``FI-2026-12-10-k98-pending-message-inplace-batch.md``):

   * **Delivery mode (``jarvis.messages.deliveryMode``):** configured in
     ``packages/core/package.json`` under the ``Messages`` settings group as a
     string enum ``"queued" | "steering"`` with default ``"queued"`` and read
     live via an injected ``deliveryMode?: () => 'queued' | 'steering'``
     callback on ``MessagePathOptions``.

     * In ``steering`` mode, ``deliverMessages`` dispatches only the newly
       eligible messages (or all pending messages on manual delivery) with a
       fresh UUID and ``kind: 'steering'`` without queue batching, requiring
       confirmed host acceptance (matching echo with ``origin.clientId ===
       link.clientId``, ``origin.clientSeq === seq``, and no
       ``rejectionReason``). Verified at runtime
       (``FI-2026-12-04-ahp-steering-pending-message.md``): ``kind: 'steering'``
       starts a turn immediately on an idle chat and steers a busy chat without
       destroying the running turn. Only after confirmed acceptance are the
       dispatched message IDs consumed via the ``onBatchConsumed`` callback
       (idempotent if ``chat/turnStarted`` also fired on an idle chat). An
       acknowledgement timeout (``no echo``) or host rejection (such as
       ``"The session provider does not support steering messages."``) throws
       without calling ``onBatchConsumed`` and without marking ``notified``
       (``REQ_COM_NOTIFY`` AC-7).
     * In ``queued`` mode, **Host Ordering Guarantee** (verified against VS Code
       1.150 ``agentHostMain.js``, protocol 1.2.0): the Agent Host
       ``_stateManager`` applies every client ``chat/pendingMessageSet`` and
       server ``chat/turnStarted`` on a chat channel sequentially and emits
       action envelopes to subscribers in exact application order, and
       ``chat/pendingMessageRemoved`` (``kind: 'queued'``) is a
       client-dispatchable action (since protocol 0.4.0) that removes a waiting
       entry by ``id`` (no-op if already absent). Therefore:

       * If an in-place ``chat/pendingMessageSet`` is applied **before** the
         host starts the waiting batch, the accepted echo arrives **before**
         ``chat/turnStarted(queuedMessageId === batchId)`` and the started turn
         carries the extended payload.
       * If the host starts the prior waiting payload **before** applying the
         in-place ``chat/pendingMessageSet``,
         ``chat/turnStarted(queuedMessageId === batchId)`` arrives **before**
         the echo, the started turn carries only the prior committed payload,
         and the late ``chat/pendingMessageSet`` lands in ``state.queuedMessages``
         behind the now-running turn.

       To uphold ``REQ_COM_NOTIFY`` AC-6 and AC-7 across both orderings,
       reconnects, and restarts, ``MessagePath`` maintains:

       * Two-phase per-chat batch state
         ``pendingBatches: Map<string, { batchId: string; committedIds: string[]; inFlight?: { clientSeq: number; candidateIds: string[]; isExtension: boolean; supersededByStart: boolean } }>``
         keyed by chat channel;
       * ``consumedBatchIds: Set<string>`` recording every ``queuedMessageId``
         observed in ``chat/turnStarted`` (plus ``consumedMessageIds: Set<string>``
         recording message IDs already retired by ``consumeBatch``) so a stale
         ``subscribe`` snapshot can never re-select a consumed batch ID or
         replay already-retired messages;
       * Durable recovery across reconnect and restart: ``detach()`` clears
         only ``inFlight`` (removing entries whose ``committedIds`` is empty)
         and retains committed ``pendingBatches`` entries and
         ``consumedBatchIds`` across in-process reconnects; for cold restarts
         (new ``MessagePath`` instance), an injected
         ``lookupBatchIds?: (batchId: string) => string[]`` callback reads the
         exact ``inbox/*.json`` IDs stamped with ``batchId`` by
         ``markNotified(messagesDir, ids, batchId)``, and an injected
         ``lookupPendingMessages?: (actorName: string, workingFolder: string) => DeliveryMessage[]``
         callback returns stamped ``inbox/*.json`` records (carrying
         ``batchId``) for turn-history reconciliation on reattach.

       Delivery steps in ``queued`` mode:

       1. Before dispatching, ``deliverMessages`` resolves ``chatChannel``
          (``defaultChat``) and reads the chat snapshot via
          ``await this.snapshot(chatChannel)``. Any entry in
          ``state.queuedMessages`` whose ``id`` is in ``consumedBatchIds`` is
          ignored immediately (stale snapshot guard). Next, ``deliverMessages``
          runs missed turn-start reconciliation (step 8) against
          ``state.queuedMessages``, ``state.activeTurn``, and ``state.turns`` on
          the stamped records in ``allPending``; any newly retired IDs are
          excluded from both ``allPending`` and ``messages``, and if no
          undelivered messages remain, ``deliverMessages`` returns
          ``{ ...chat, batchId: '', messageIds: [] }`` without dispatching.
       2. ``deliverMessages`` selects:

          * **In-session extension:** if ``existing = pendingBatches.get(chatChannel)``
            is present, ``!consumedBatchIds.has(existing.batchId)``, and
            ``state.queuedMessages.some(q => q.id === existing.batchId)``;
          * **Reconnect/restart recovery:** else if ``state.queuedMessages``
            contains a ``queued`` entry whose ``id`` is NOT in
            ``consumedBatchIds`` and whose ``message.text`` starts with
            ``[Jarvis Message | from:``, recover its exact ``committedIds`` via
            ``lookupBatchIds(entry.id)`` (never assuming an empty committed set
            when persisted membership exists) and extend ``entry.id``;
          * **Fresh batch:** otherwise mint ``randomUUID()`` carrying only the
            newly eligible messages (filtered to exclude any ID already in
            ``consumedMessageIds``), never reusing a consumed ``id``.
       3. **Synchronous pre-dispatch guard (zero ``await`` before dispatch):**
          Immediately before ``link.dispatch`` (with no ``await`` in between),
          when attempting an extension of ``batchId``, ``MessagePath`` re-checks
          ``!consumedBatchIds.has(batchId)`` (and for in-session extension,
          ``pendingBatches.get(chatChannel)?.batchId === batchId``). If
          ``chat/turnStarted`` already consumed ``batchId`` while ``snapshot``
          was awaiting, ``MessagePath`` aborts the extension, filters out
          ``consumedMessageIds``, and dispatches a fresh UUID carrying only the
          remaining undelivered messages.
       4. **Two-phase tracking (never overwrite ``committedIds`` before
          acceptance):** For a fresh batch, ``MessagePath`` inserts
          ``{ batchId, committedIds: [], inFlight: { clientSeq, candidateIds, isExtension: false, supersededByStart: false } }``
          before awaiting echo. For an extension (in-session or recovered),
          ``MessagePath`` preserves ``committedIds`` unchanged and attaches
          ``inFlight: { clientSeq, candidateIds, isExtension: true, supersededByStart: false }``.
          ``chat/pendingMessageSet`` requires confirmed host echo acceptance
          (acknowledgement timeout ``no echo`` or rejection throws).
       5. **Synchronous promotion on accepted echo:** Inside
          ``handleNotification``, when an accepted echo arrives
          (``origin.clientId === link.clientId && origin.clientSeq === inFlight.clientSeq && !env.rejectionReason``)
          and ``!inFlight.supersededByStart``, ``MessagePath`` synchronously
          promotes ``batch.committedIds = inFlight.candidateIds`` and clears
          ``batch.inFlight`` before any subsequent ``chat/turnStarted`` envelope
          is processed. After confirmed acceptance, ``deliverMessages`` returns
          the committed ``batchId`` so ``Announcer`` persists
          ``markNotified(messagesDir, ids, batchId)``. On rejection or timeout,
          ``MessagePath`` clears ``inFlight`` (deleting the entry if
          ``committedIds`` is empty, or preserving the prior ``committedIds`` if
          an extension failed) and throws without consuming messages.
       6. **Turn-start archiving & ``supersededByStart`` recovery
          (``REQ_COM_NOTIFY`` AC-6, AC-7):** Inside ``handleNotification``, on
          ``case 'chat/turnStarted':`` for ``channel`` where
          ``typeof a.queuedMessageId === 'string'``:

          * Record ``consumedBatchIds.add(a.queuedMessageId)``.
          * Look up ``batch = pendingBatches.get(channel)`` matching
            ``batch.batchId === a.queuedMessageId``.
          * Determine ``idsToConsume``: if ``batch`` matches and
            ``batch.committedIds.length > 0``, use ``batch.committedIds`` (never
            unconfirmed ``inFlight.candidateIds``); else if ``batch?.inFlight && !batch.inFlight.isExtension``,
            use ``batch.inFlight.candidateIds``; else fall back to
            ``lookupBatchIds(a.queuedMessageId)`` (retiring exact committed IDs
            after a cold restart even when no new message arrived).
          * If ``batch?.inFlight && batch.inFlight.isExtension``, set
            ``batch.inFlight.supersededByStart = true``.
          * If ``batch`` matched, remove ``channel`` from ``pendingBatches``;
            when ``idsToConsume.length > 0``, record them in
            ``consumedMessageIds``, invoke ``onBatchConsumed(idsToConsume)``,
            and log at ``info`` level (metadata only — never message text;
            ``DES_COM_LOGGING``).
       7. **Cancelling stale replacement after ``supersededByStart``:** When the
          in-flight extension's ``send()`` completes and sees
          ``inFlight.supersededByStart === true``, ``MessagePath`` dispatches
          ``{ type: 'chat/pendingMessageRemoved', kind: 'queued', id: staleBatchId }``
          to remove the stale queued entry from ``state.queuedMessages`` (never
          replaying already-started messages and never leaving the consumed ID
          queued), and then dispatches a fresh UUID (``kind: 'queued'``)
          containing only the remaining undelivered messages
          (``candidateIds`` minus ``committedIds`` and ``consumedMessageIds``).
       8. **Missed turn-start reconciliation (warm reconnect & cold restart;
          ``REQ_COM_NOTIFY`` AC-7):** Verified against VS Code 1.150
          ``agentHostMain.js`` (protocol 1.2.0): ``chat/turnStarted`` copies
          ``pendingMessage.message`` verbatim into ``activeTurn.message``, and
          turn completion (``chat/turnComplete``, ``chat/turnCancelled``,
          ``chat/error``) preserves ``message`` on the appended entry of
          ``state.turns``; by contrast, host ``reconnect`` replay
          (``lastSeenServerSeq``) applies only within the client grace window
          and cannot cover cold restarts or evicted sequence windows.
          Therefore, ``MessagePath`` reconciles stamped ``inbox/`` records
          (``typeof m.batchId === 'string' && m.batchId.length > 0``) against
          chat snapshots in two places: (a) inside ``track(session)`` when a
          session is subscribed lazily (open, delivery, or open Actor tab),
          using ``lookupPendingMessages(tracked.title, tracked.workingFolder)``
          without creating any chat, and (b) inside ``deliverMessages`` right
          after ``snapshot(chatChannel)`` (and in ``steering`` mode before
          dispatch when any pending message carries a ``batchId``). For each
          stamped candidate ``m``:

          * If ``m.batchId`` is still present in active
            ``state.queuedMessages`` (excluding IDs in ``consumedBatchIds``),
            leave ``m`` waiting (do not retire).
          * Otherwise inspect every turn in
            ``[...(state.turns ?? []), ...(state.activeTurn ? [state.activeTurn] : [])]``
            whose ``turn.message?.text`` starts with
            ``[Jarvis Message | from:``. Compute ``block = formatDeliveryBatch([m], () => formatSender(m.sender, m.destination))``
            and match ``block`` strictly at framed block boundaries: preceded by
            start-of-string or ``\n\n``, and followed by end-of-string or
            ``\n\n[Jarvis Message | from:`` (plus space).
          * For each matched message ``m``: record ``m.batchId`` in
            ``consumedBatchIds``, remove any matching ``pendingBatches`` entry
            for ``chatChannel``, record ``m.id`` in ``consumedMessageIds``,
            invoke ``onBatchConsumed(matchedIds)`` to archive it and notify the
            Messages view, and log at ``info`` level (metadata only).
          * If ``m.batchId`` is absent from ``state.queuedMessages`` and ``m``
            does NOT match any started turn (for example, the queued entry was
            cancelled or dropped without starting), do NOT retire ``m`` (keeping
            it recoverable in ``inbox/``); clear only any stale in-memory
            ``pendingBatches`` entry whose ``batchId`` is no longer queued.
          * Unnotified messages without a ``batchId`` are never retired by
            reconciliation.
       9. **Stalled and orphaned batches (``REQ_COM_NOTIFY`` AC-9; K189):**
          Observed 2026-12-24: after the Agent Host resumed an evicted session,
          accepted batches never started a turn, their files stayed
          ``notified: true`` with a ``batchId``, and every later delivery
          logged ``delivered N waiting message(s)`` without a turn. The
          ``Announcer`` skipped notified messages, and a manual delivery only
          re-sent them under the same waiting entry. Why the host did not
          start the entry was **open** in K189 and is the held chat below
          (K190); other causes are not shown by the logs, so recovery does not
          depend on a cause. After step 8 (so started messages
          are already retired), ``deliverMessages`` classifies every stamped,
          unconsumed message of ``allPending`` against the fresh snapshot:

          * **live:** ``batchId`` is in ``state.queuedMessages`` and
            ``state.activeTurn`` is set; left alone (the in-place update of
            step 2 still applies when newly eligible messages arrive);
          * **stalled:** ``batchId`` is in ``state.queuedMessages`` and there is
            no ``state.activeTurn``;
          * **orphaned:** ``batchId`` is in neither ``state.queuedMessages``,
            ``consumedBatchIds``, nor a started turn.

          A stalled or orphaned message is *due* when this ``MessagePath`` did
          not dispatch its batch, or when the batch was accepted at least
          ``stallGraceMs`` ago (``MessagePathOptions.stallGraceMs``, default
          30000 ms; the in-memory map ``acceptedAt: Map<batchId, epoch ms>`` is
          set on promotion in step 5). The grace period keeps the sweep that
          ``markNotified`` itself triggers from judging a batch that the host is
          about to start. Manual delivery treats every stalled or orphaned
          message as due. For due messages:

          * **Held chat (K190, ``REQ_COM_NOTIFY`` AC-10):** no
            ``state.activeTurn`` and the last entry of ``state.turns`` has
            ``state: 'error'`` and a last response part of kind ``error`` with
            ``resumable: true``. The host's ``_tryConsumeNextQueuedMessage``
            (VS Code 1.150) returns before it picks any entry, queued or
            steering, so a recovery cannot start anything; the User retries the
            request in the chat (``Try Again``) and the host then starts the
            queued entry. Jarvis does not bypass the gate with
            ``chat/turnStarted`` (User decision, K190). Nothing is removed,
            replaced or re-stamped, and stalled batches stay as they are
            (``stalled`` does not apply). Newly eligible messages and due
            orphans join the waiting batch of step 2 (live entry extension or
            ``Fresh batch``, ``kind: 'queued'``) even in ``steering`` mode,
            because a ``steering`` entry is held in the same way. The log line
            is ``<n> message(s) held until the chat is retried`` at ``warn``
            level, never ``delivered``; step 8 consumes them on
            ``chat/turnStarted``. Whenever step 9 inspects a chat snapshot,
            ``MessagePath`` also updates ``onChatErrorState(session, held)``
            (``DES_COM_STATE``, K192) — setting Error while held and clearing
            it once the host reports the chat not held (the User sent a message
            or the tail is no longer resumable), after which the normal
            classification applies.
          * **Idle chat (no ``state.activeTurn``, not held):** dispatch
            ``chat/pendingMessageRemoved`` with the ``kind`` of that entry in
            ``state.queuedMessages`` (``queued`` when it has none) for each stalled
            ``batchId`` and drop its ``pendingBatches`` entry; then deliver the
            due messages together with the newly eligible ones as one
            ``steering`` message with a fresh ``jarvis:<UUID>`` id, regardless
            of ``jarvis.messages.deliveryMode``, with the acceptance rules and
            consume-on-acceptance of the ``steering`` branch (a ``steering``
            message starts a turn immediately on an idle chat,
            ``FI-2026-12-04-ahp-steering-pending-message.md``).
          * **Busy chat:** nothing is removed, because a busy chat cannot have
            a stalled entry. In every delivery mode due orphans join the
            waiting batch of step 2 (live entry extension or ``Fresh batch``,
            ``kind: 'queued'``), never a ``steering`` send into the active
            turn, and are archived when that batch starts (in ``steering``
            mode the newly eligible arrivals still steer as before, and the
            orphans take the separate queued entry). The in-place merge keeps
            the live entry's members and the newly eligible arrivals, and omits
            an orphan that is still within the grace period, so an early replay
            and a re-stamp of that orphan cannot occur.

          A rejection or missing echo throws without archiving; the records
          stay in ``inbox/``, and ``MessagePath`` logs the recovery failure at
          ``warn`` level once per ``batchId`` so a later sweep does not repeat
          the warning. Every recovery logs
          ``recovered <n> stalled|orphaned message(s)`` for the Actor at
          ``warn`` level (metadata only, ``DES_COM_LOGGING``).
          The host matches ``chat/pendingMessageRemoved`` on ``id`` AND ``kind``
          and still echoes it when nothing matches, so ``removeQueued`` always
          uses the entry's own ``kind`` (a ``steering`` entry sent as ``queued``
          stayed behind and stacked duplicates, K190). The removal of a stalled
          entry requires confirmed host echo and the entry's absence from the
          next ``state.queuedMessages`` (unlike ``removeQueued`` in the in-place
          path, which only warns on a missing echo); on a missing echo or rejection the steering delivery is not
          sent and the records stay in ``inbox/`` for the next sweep, because
          the old entry may still start. Live members of a busy chat are never
          sent as steering during manual delivery; they stay with their queued
          entry (in-place merge, step 2).
          **Guarantee (settled by the Architect in autonomous mode, USER REVIEW
          REQUIRED):** unstarted messages are retried and a confirmed start is
          never knowingly replayed; exactly-once action is not promised.
          **Residual (named):** a manual delivery in the instant before a host
          start can duplicate a message; step 8 runs first and the idle check
          follows the same snapshot, so the window is one host round trip.

.. design:: Actor Session Binding
   :id: DES_COM_BINDING
   :status: implemented
   :details: REQ_ACTOR_SESSIONRESET; REQ_COM_CHATNAME; REQ_ACTOR_WORKTREE
   :links: US_COM_NAME; US_COM_SENDER; DES_ACTOR_ADDRESS; DES_ACTOR_WORKTREE; DES_COM_TOOLS; DES_COM_INJECT; DES_COM_CLIENTMODULE

   **Description:**
   How the client knows which session is the chat of which Actor.

   **No record:** The name of the chat is the key. The client keeps no file and
   no list of its own. It asks the Agent Host for the sessions when it needs
   one (``listSessions``), so a session is found even when the chat was created
   by another window or by an earlier run (User, 2026-10-28).

   **Finding the chat of an Actor** (``REQ_COM_CHATNAME`` AC-2 and AC-3):

   1. Take the sessions of the Agent Host whose title is exactly the name of the
      Actor and whose working folder is the working folder of the Actor: the
      workspace of the window for a root Actor, ``worktreeFolder`` for a worktree
      Actor (``DES_ACTOR_WORKTREE``). The working
      folders are the ``workingDirectories`` of the session summary; they are
      compared after normalising the ``file:`` spelling, the ``%3A`` and the case of a
      drive letter on every platform (``FI-2026-10-28``); the rest of the path is
      case-insensitive only where the file system is (not on Linux). The folder keeps an Actor of
      another workspace, and an Actor of another worktree, with the same name apart. When several remain, take the
      one modified last and log a warning that includes the working folder
      (``${matches.length} chats carry the name of Actor "${actorName}" in ${workingFolder}; using ${matches[0].session}``),
      because titles are not unique (``REQ_COM_CHATNAME`` AC-7).
   2. When none remains, create the chat as described below.

   A User who renames the chat of an Actor takes it out of this lookup; the
   next delivery then creates a new chat.

   **Archived chats:** A session with the status bit ``IsArchived`` (64) is an
   archived chat; the Agents window archives it with Mark done, and the editor
   shows it read-only (User run, 2026-10-28). A chat that is not archived goes
   first, and the one modified last among those is taken. When only archived
   chats carry the name, the client takes the one modified last and restores it
   with ``session/isArchivedChanged`` ``false``, the action of Restore in the
   Agents window, before it opens the chat or delivers to it (``REQ_COM_CHATNAME``
   AC-6). Delete in the Agents window removes the session; then the lookup finds
   none and creates a new chat.

   **Creating the chat of an Actor:** The following steps run in this order
   (``REQ_COM_CHATNAME`` AC-1, ``REQ_COM_NOTIFY`` AC-5):

   1. ``createSession`` with the working folder of the Actor (the workspace for
      a root Actor, the folder of the worktree for a worktree Actor),
      ``isolation`` ``folder``, the tools of ``DES_COM_TOOLS`` and, for each
      setting of ``DES_COM_SESSIONCONFIG`` that is ``true``, its configuration
      key. The call has no field for
      an agent. The agent is carried by each message that is written into the
      chat (``DES_COM_INJECT``).
   2. The start-up instruction (``DES_COM_INJECT``): it tells the Actor who it
      is and where its memory is, and asks it to read the memory
      (``DES_ACTOR_INITPROMPT``).
   3. The title: the name of the Actor, set by ``session/titleChanged`` right
      after the first item has been queued. Then ``findOrCreate`` syncs the
      chat picker via check-then-set ``chat/draftChanged``
      (``DES_COM_INJECT``), reading the Actor name from the tracked title.
   4. Only then may the announcement of ``DES_COM_INBOX`` be queued. The
      Agent Host takes the queued items one after the other.

   **Missing working folder:** Before step 1, and before opening or delivering,
   the client tests that the working folder of the Actor is a directory. When it
   is not, it shows
   ``Jarvis: The worktree folder of Actor "<address>" does not exist: <folder>``
   as an error notification and stops: no session, no agent file and no message
   is created (``REQ_ACTOR_WORKTREE`` AC-6).

   Calls for one Actor run one after the other, so that two deliveries at the
   same time create one chat and not two. The lock is keyed by the canonical
   address of the Actor, so same-named Actors of different locations do not
   wait for each other and do not share a chat. The publication of the tools
   (``DES_COM_TOOLS``) covers the chats of the Actors of every location: each
   session that ``actorOfChat`` matches to an Actor gets the tools.

   **Disposing the chat of an Actor** (``DES_ACTOR_SESSIONRESET``,
   ``REQ_ACTOR_SESSIONRESET`` AC-4 and AC-5): the client offers two calls.

   * ``findActorChatSessions(name, workingFolder)`` returns the addresses of every session that
     matches the Actor by step 1 of "Finding the chat of an Actor", archived ones
     included, from ``listSessions``.
   * ``disposeChatSessions(address, sessions)`` runs under the lock of the
     canonical ``address`` of the Actor, so it does not overlap a creation. For each session it
     sends ``disposeSession`` with ``channel`` set to the session address (live
     verified, K123 Contract). The host answers ``null`` without an error for a session it does
     not know or has already disposed (live probe, K123), so that case needs no
     special handling. After a disposal the client
     forgets the session at once: it drops it from ``tracked`` and from
     ``chatToSession`` with its chats, from the subscriptions, the announced ids
     and the pending messages of the message path, and it removes it from the
     set of ``DES_COM_STATE``, which emits to its listeners. A later
     ``root/sessionRemoved`` finds nothing and changes nothing. Any other error
     is kept, the remaining sessions are still disposed, and the call throws the
     first error at the end.

   **Title:** The harness keeps a title that a client has set and generates one
   only when none is set. A title set right after the first item stayed through
   all turns (``FI-2026-10-28``, this build and the default model).

   **Finding the Actor of a chat** (the sender of a tool call,
   ``DES_COM_TOOLS``): the Actor whose name equals the title of the calling
   session and whose working folder equals the working folder of that session
   (``actorOfChat``, ``DES_ACTOR_ADDRESS``). The title is read from the
   session, not from the chat; a second
   chat of a session has an empty title. A chat without exactly one match is no
   Actor chat. The User can rename a session at any time, so the client resolves the
   Actor again on each ``titleChanged`` and keys its state on the session
   address.

   **Acceptance Criteria:**

   * AC-1: The chat of an Actor is found by its canonical name (``name`` for a
     root Actor, ``name@worktree`` for a worktree Actor) and its working folder,
     so two Actors of the same base name in different locations have two chats
     with distinct tab titles and one never finds the chat of the other.
   * AC-2: A chat is created with the working folder of its Actor and
     ``isolation`` ``folder``; the title is the canonical name of the Actor
     (``name`` for a root Actor, ``name@worktree`` for a worktree Actor).
   * AC-3: Opening, delivering and creating a chat for an Actor whose working
     folder is missing creates nothing and shows the missing-working-folder
     error.
   * AC-4: Calls for one canonical address are serialized; calls for different
     addresses are not.
   * AC-5: When several sessions match an Actor in one working folder, the
     logged warning includes ``workingFolder`` while chat selection (non-archived
     first, then most recently modified) and routing stay unchanged.
   * AC-6: After ``disposeChatSessions`` the client holds no entry for the
     disposed session in any map of the message path, and the lookup of the
     Actor's chat finds none of them.
   * AC-7: ``disposeChatSessions`` and a creation for the same canonical address
     do not overlap.

.. design:: Actor Session Approval and Sandbox Settings
   :id: DES_COM_SESSIONCONFIG
   :status: implemented
   :details: REQ_COM_SESSIONCONFIG
   :links: DES_COM_BINDING; DES_COM_CLIENTMODULE

   **Description:**
   The client applies two opt-in settings to Actor sessions through the session
   configuration of the Agent Host (AHP 1.2.0).

   **Setting definitions** (``contributes.configuration``, Actors group, in
   ``packages/core/package.json``; defined here because ``DES_CFG_MANIFEST`` is
   a snapshot, as ``DES_CFG_IGNOREMANAGER`` notes):

   .. code-block:: json

      {
        "jarvis.actors.autoApprove": {
          "type": "boolean",
          "default": false,
          "scope": "resource",
          "description": "When true, Jarvis sets Allow All (autoApprove) on the sessions of your Actors, so they run tool calls without asking you. Off by default. Switching it off does not change sessions that already have it."
        },
        "jarvis.actors.sandboxOff": {
          "type": "boolean",
          "default": false,
          "scope": "resource",
          "description": "When true, Jarvis turns the sandbox off (sandboxEnabled: off) for the sessions of your Actors. Off by default. Switching it off does not change sessions that already have it."
        }
      }

   **Configuration keys (read from the installed Agent Host,
   ``agentHostMain.js`` of VS Code ``1.150``):** ``autoApprove`` is a string
   with the values ``default``, ``assisted`` and ``autoApprove``;
   ``sandboxEnabled`` is a string with the values ``default``, ``on`` and
   ``off``. Both are ``sessionMutable`` and ``chatMutable``. The client sets the
   value ``autoApprove`` and the value ``off``, and no other value.

   **Where it applies (``REQ_COM_SESSIONCONFIG`` AC-2 to AC-5):**

   * Creation: ``createSession`` receives ``config`` with ``isolation: 'folder'``
     and, per setting that is ``true``, its key and value.
   * Existing session: after the lookup of ``DES_COM_BINDING`` has chosen the
     session, and before opening or delivering, the client compares the
     ``config.values`` of the session snapshot with the wanted values and, when a
     key differs, dispatches ``session/configChanged`` with
     ``{ session, config: { <key>: <value> } }`` (the Host merges the keys into
     the values). It remembers the session in a per-connection set and does not
     send again. A session that a lookup does not choose is not touched.
   * Settings are read at each application, so a setting switched on later
     applies at the next open or delivery.
   * Off: no key is sent and no session is changed, also when the setting was
     on before.

   **Failure:** A rejected or failed change is logged as a warning with the Actor
   and the key; the open or delivery goes on (``REQ_COM_SESSIONCONFIG`` AC-6).

   **Acceptance Criteria:**

   * AC-1: With both settings ``false``, no ``createSession`` ``config`` key other
     than ``isolation`` and no ``session/configChanged`` is sent by the client.
   * AC-2: With ``jarvis.actors.autoApprove`` ``true`` a created session carries
     ``autoApprove: 'autoApprove'`` and with ``jarvis.actors.sandboxOff`` ``true``
     ``sandboxEnabled: 'off'``; each key only for its own setting.
   * AC-3: With a setting ``true``, an existing Actor session whose
     ``config.values`` differ receives one ``session/configChanged`` carrying only
     the differing key, once per connection, and one that already has the value
     receives none.
   * AC-4: A rejected change logs the warning and the delivery still happens.
   * AC-5: Switching a setting to ``false`` sends nothing.

.. design:: Opening an Actor Chat
   :id: DES_COM_OPEN
   :status: implemented
   :details: REQ_COM_OPEN; REQ_ACTOR_ADDRESS
   :links: DES_COM_BINDING; DES_COM_CLIENTMODULE

   **Description:**
   The commands ``jarvis.openActorSession`` (click and Open on an Actor node) and
   ``jarvis.openMessageActorChat`` (label click of an Actor group in the Messages
   view, and click on an Actor in the message-flow diagram, ``DES_FLOW_ACTORCLICK``)
   call the client. ``jarvis.openMessageActorChat`` takes any object with a
   ``destination``, which is a canonical address, resolves it with
   ``resolveAddress`` from the root to the Actor and so to its working folder,
   and only finds the chat.

   **Algorithm:**

   1. Find the chat of the Actor (``DES_COM_BINDING``). For the Actors tree, create
      it when it is missing; for the Messages view, do nothing when it is missing
      (``REQ_COM_OPEN`` AC-3).
   2. Read ``vscode.window.tabGroups.all``. The editor addresses a session of the
      Agent Host as ``agent-host-<provider>:/<id>``, that is the session address
      with the prefix ``agent-host-``; the address without the prefix belongs to
      the Copilot CLI provider and opens an empty chat (User run, 2026-10-28).
      A tab shows the chat when ``tab.input.uri.toString()`` equals that
      editor address (the tab label is not reliable and is not used). When such a
      tab exists, call ``vscode.open`` with the editor address and the
      ``viewColumn`` of its group, which shows that tab. Otherwise call
      ``vscode.open`` with the editor address and ``ViewColumn.One``. Both with
      ``preview: false``. Other ways failed in the User run: ``vscode.open`` on
      ``copilotcli:/`` and ``ahp-session:/``, a ``agent-host-session://`` link and
      ``openSessionInEditorGroup``.
   3. The window whose extension host runs the command opens the chat; no routing by
      workspace takes place.
   4. While the client has no connection, show an information message and open
      nothing (``REQ_COM_OPEN`` AC-5).

   A delivery never calls this function (``REQ_COM_OPEN`` AC-4). The creation
   of an Actor calls it when ``jarvis.actors.openSessionOnCreate`` is ``true``
   (``DES_ACTOR_CREATE`` step 7, ``REQ_COM_OPEN`` AC-6).

   **Focus:** The open call does not steal the focus from the chat in which the
   User is typing (User run in a window with focus, 2026-10-28).

.. design:: Actor State in the Tree
   :id: DES_COM_STATE
   :status: implemented
   :details: REQ_COM_STATE; REQ_ACTOR_WORKTREE
   :links: DES_ACTOR_SESSIONRESET; DES_COM_CLIENTMODULE; DES_COM_BINDING

   **Description:**
   How the client turns the status of the sessions into the state of the Actors
   (``FI-2026-10-28-ahp-probe4-activity-signals``).

   **Source:** The client keeps its subscription to the root channel
   ``ahp-root://``. It reads ``listSessions`` after each connection, also a new
   one, because notifications are not repeated. After that it follows
   ``root/sessionAdded``, ``root/sessionSummaryChanged`` and
   ``root/sessionRemoved``. A change arrives about 100 ms after the action. The
   module removes a session that it disposed itself at once and emits, without
   waiting for ``root/sessionRemoved`` (``DES_COM_BINDING``). The
   module offers ``onSessionsChanged(listener)``; the listener receives the
   sessions with address, title, working folders, status, and ``modifiedAt``.

   **Status to state:** The status of a session is a set of bits: ``Idle`` 1,
   ``Error`` 2, ``InProgress`` 8, ``InputNeeded`` 24; ``IsRead`` 32 and
   ``IsArchived`` 64 are ignored here. The state is Waiting when the
   ``InputNeeded`` part is set, otherwise Working when ``InProgress`` is set,
   otherwise Error when ``Error`` is set, otherwise Idle. A cancelled turn gives
   Idle. A failed turn keeps Error until the next turn runs. A client tool in
   flight, a compaction and a subagent change nothing.

   **Failed last turn (K190, K192, ``REQ_COM_STATE`` AC-9):** The host sets the
   ``Error`` bit only when the ``chat/error`` action is applied; every later
   recomputation of the chat status (``ZC`` in VS Code 1.150
   ``agentHostMain.js``) yields exactly one of Idle, InProgress or InputNeeded.
   When a message is delivered or recovered (``DES_COM_INJECT`` step 9),
   ``MessagePath`` already fetches the chat snapshot and checks whether it is
   held on a resumable-error tail (``isHeldChat``). Only from that snapshot —
   **never** via an eager ``onSessionsChanged`` scan of idle sessions on
   startup or reconnect — ``MessagePath`` emits
   ``onChatErrorState(session, held)`` so ``ActorActivity`` marks the Actor as
   Error while a message is stuck in the host (and clears it if the snapshot is
   no longer held). ``checkSessionLastTurnError`` and the ``lastTurnErrors``
   cache are removed; ``ActorActivity.update`` also clears a session's failed
   mark as soon as the session status reports ``working`` or ``waiting`` (so a
   successful retry clears Error without another delivery snapshot or any extra
   ``subscribe``). Idle sessions with no stuck message are never subscribed
   solely to probe their last turn.

   **Reconnect ordering (K192):** In ``AhpClient.handleWorkerReady``,
   ``this.path.attach(link)`` and ``this.ready = true`` run **before**
   ``this.sessions.begin()`` / ``this.sessions.finish(sessions)`` so no
   ``onSessionsChanged`` listener can observe sessions before the host link is
   attached and throw ``Jarvis is not connected to the Agent Host``. If the
   automations adapter fails to attach, ``this.sessions`` is still published so
   session state stays up to date.

   **Actor:** A session belongs to the Actor whose name equals its title and whose
   working folder is the working folder of the Actor (``DES_COM_BINDING``), so
   the state of an Actor is the state of its own chats only, also when another
   location has an Actor of the same name. When
   several sessions carry the name of an Actor, the strongest state shows (Error,
   Waiting, Working, Idle), and ``ActorActivity.lastActiveAt(id)`` records the
   maximum ``modifiedTime(session)`` across those sessions (``0`` when no
   matching session or valid ``modifiedAt`` exists) for ``priority-recent``
   sorting in ``DES_ACTOR_TREE``. A session of no Actor is ignored.

   **Tree:** The extension passes the state and ``lastActiveAt`` per Actor to
   ``ActorTreeProvider``, which refreshes only when the state or ``lastActiveAt``
   of an Actor changes. The icons are a red
   ``error`` (circle with a cross) for Error, a blue ``question`` for Waiting and
   an animated ``loading~spin`` for Working (the spin modifier animates the icon
   of a tree node, User run, 2026-10-28); Idle sets no icon. The state is shown
   before the mark of a recording and before any indicator (``DES_ACTOR_TREE``
   AC-6). While the client has no connection the extension passes no state.

   **Replaces:** the former ``ActivityTracker``; nothing else supplies the state.

.. design:: Shared AHP Automations Adapter
   :id: DES_COM_AUTOMATIONS
   :status: implemented
   :details: REQ_COM_AUTOMATIONS
   :links: DES_COM_CLIENTMODULE; DES_COM_BINDING; DES_COM_INJECT

   **Description:**
   ``packages/core/src/engine/ahp/automations.ts`` (zero ``vscode`` imports,
   attached to ``AhpClient`` alongside ``MessagePath``) implements the single
   shared interface ``AhpAutomationsPort`` for both Reminders (Goal 1) and
   Heartbeats (Goal 2).

   **Shared interface (``packages/core/src/engine/ahp/automations.ts``):**

   .. code-block:: typescript

      export const AUTOMATIONS_CHANNEL = 'ahp-automations://';
      export type JarvisAutomationKind = 'reminder' | 'heartbeat';

      export interface JarvisAutomationTarget {
          actor: string;                 // canonical Actor address/name
          session: string;               // AHP session channel (e.g. copilotcli:/<uuid>)
          chat: string;                  // AHP chat channel inside the session
          provider: string;              // e.g. 'copilotcli'
          workingDirectories: string[];  // file:// URIs for definition.session
      }

      export interface ScheduleAutomationRequest {
          kind: JarvisAutomationKind;
          title: string;
          text: string;                  // preamble '[Jarvis Reminder] ' or '[Jarvis Heartbeat] ' prepended if absent
          target: JarvisAutomationTarget;
          runAt: string;                 // ISO 8601 future timestamp
          enabled?: boolean;             // defaults to true (false used for paused heartbeats)
          id?: string;                   // optional stable Jarvis id; defaults to generated UUID
          resource?: string;             // optional deterministic resource URI (e.g. Heartbeat successor dedupe)
          creationId?: string;           // optional deterministic vscode.automationCreationId
          meta?: Record<string, unknown>;
      }

      export interface JarvisAutomationEntry {
          resource: string;              // ahp-automation:/scheduled-chat-<uuid>
          id: string;                    // _meta['jarvis.id'] or creation UUID
          kind: JarvisAutomationKind;
          workspace?: string;            // canonical normalized workspace root (_meta['jarvis.workspace'])
          title: string;
          text: string;                  // message text without Jarvis preamble
          rawText: string;               // full definition.message.text
          actor: string;                 // _meta['jarvis.actor']
          session: string;               // _meta['vscode.scheduledChat'].conversation.session
          chat: string;                  // _meta['vscode.scheduledChat'].conversation.chat
          provider: string;
          workingDirectories: string[];
          runAt: string;
          nextRunAt?: string;
          createdAt?: string;
          enabled: boolean;
          lastRunStatus?: string;        // runs[].lifecycle.status
          lastRunCompletedAt?: string;   // runs[].lifecycle.completedAt
          meta: Record<string, unknown>;
      }

      export interface UpdateAutomationChanges {
          enabled?: boolean;
          triggers?: Array<{ id: string; kind: 'oneTime'; runAt: string }>;
          _meta?: Record<string, unknown>;
      }

      export interface AhpAutomationsPort {
          isAvailable(): boolean;
          unavailableReason(): string | undefined;
          list(filter?: { kind?: JarvisAutomationKind; actor?: string; session?: string }): JarvisAutomationEntry[];
          schedule(req: ScheduleAutomationRequest): Promise<JarvisAutomationEntry>;
          update(resourceOrId: string, changes: UpdateAutomationChanges): Promise<JarvisAutomationEntry>;
          remove(resourceOrId: string): Promise<boolean>;
          onChanged(listener: (entries: JarvisAutomationEntry[]) => void): () => void;
          onCompleted(listener: (entry: JarvisAutomationEntry) => void): () => void;
      }

   **Production wire-shape parser:** ``parseAutomationEntry(raw: unknown):
   JarvisAutomationEntry | undefined`` is exported from ``automations.ts`` and
   reads the installed Agent Host wire shape directly (``resource``,
   ``definition.{title, message.text, session.{provider, workingDirectories},
   enabled, triggers[], _meta}``, ``runs[].lifecycle.{status, completedAt}``,
   ``nextRunAt``, ``createdAt``). Entries whose ``_meta['jarvis.kind']`` is not
   ``'reminder'`` or ``'heartbeat'`` return ``undefined`` and are ignored.

   **Attach, subscribe, and notifications:**

   * ``AhpClient`` holds one ``AhpAutomationsAdapter`` instance (configured
     with ``workspaceKey = canonicalWorkspaceKey(workingFolder)`` and optional
     ``ackTimeoutMs``, default ``5000``) exposed via
     ``client.automations: AhpAutomationsPort`` and wires
     ``attach(link)`` / ``detach()`` / ``handleNotification(method, params)``
     alongside ``MessagePath``.
   * **Workspace ownership filter (F4):** ``belongsToWorkspace(entry)`` returns
     ``false`` whenever ``this.workspaceKey`` is undefined or empty (a
     folderless window owns zero workspace automations). Otherwise it returns
     ``true`` when ``entry.workspace === this.workspaceKey``, or (when
     ``entry.workspace`` is absent on a legacy/external entry) when any
     normalized ``workingDirectories`` URI matches ``this.workspaceKey``. Every
     snapshot entry, incoming ``automation/set``, ``list()``, ``update()``,
     ``remove()``, and ``onCompleted`` dispatch ignores entries that fail
     ``belongsToWorkspace``.
   * **Snapshot completion recovery & reconnect retry (F3):** On ``detach()``
     and at the start of ``attach(link)``, reset the per-connection completion
     delivery sets (``completed``, ``pendingCompleted``, and
     ``listenerCompleted``) so any completed entry that was NOT removed before
     disconnect (for example after a rejected create or mid-transition drop) is
     delivered again on the next reconnect snapshot, while already-removed
     entries are absent from the snapshot and never replay. During
     ``attach(link)``, populate ``this.entries`` from
     ``unwrapSnapshot(res).entries`` (filtered by ``belongsToWorkspace``) and
     collect any entries with ``runs[].lifecycle.status === 'completed'`` into
     a temporary list. Set ``this.reason = ''`` (making
     ``isAvailable() === true``) and call ``this.notifyChanged()`` **before**
     calling ``this.notifyCompleted(entry)`` for the collected snapshot
     completions, so listeners already registered before ``attach()`` can
     immediately dispatch ``schedule``/``remove`` without seeing
     ``subscription pending``. Late listeners registering after ``attach()``
     drain ``pendingCompleted``; per-listener tracking guarantees each
     ``resource`` emits at most once per listener within one connection.
   * **Installed Host write confirmation & rejection handling (F5):** On VS
     Code ``1.150.0``, accepted ``automation/createRequested``,
     ``automation/updateRequested``, and ``automation/removed`` mutations are
     confirmed by **server-broadcast** actions (no ``origin``, no
     ``rejectionReason``) carrying ``automation/set`` (with the canonical Host
     automation) or ``automation/removed`` (with ``resource``). Only rejected
     writes arrive with ``rejectionReason`` (plus ``origin.{clientId, clientSeq}``
     and the original dispatched ``action``). Therefore ``handleNotification``
     MUST inspect ``typeof envelope.rejectionReason === 'string'`` **first**:
     resolve any matching pending write (by ``origin.{clientId, clientSeq}``)
     with ``rejected: ${envelope.rejectionReason}`` and ``return`` immediately
     without applying the rejected ``action`` to ``this.entries``.
   * ``schedule(req)``, ``update(resourceOrId, changes)``, and
     ``remove(resourceOrId)`` each register a pending write keyed by
     ``(clientSeq, resource, expectedType, matcher?)`` before dispatching:

     - ``schedule`` resolves with the canonical ``JarvisAutomationEntry``
       parsed from the matching non-rejected ``automation/set`` (updating
       ``this.entries`` and calling ``onChanged`` only on that canonical Host
       payload).
     - ``update`` resolves with the canonical ``JarvisAutomationEntry`` from a
       non-rejected ``automation/set`` for ``resource`` **only when**
       ``matchesUpdateChanges(entry, changes)`` holds (``entry.enabled === changes.enabled``
       when specified, ``entry.runAt === changes.triggers[0]?.runAt`` when
       specified, and every requested ``jarvis.*`` key in ``changes._meta``
       matches ``entry.meta``). Any unrelated ``automation/set`` on the same
       ``resource`` (such as a run-started lifecycle update) updates
       ``this.entries`` and ``onChanged`` but leaves the pending ``update``
       waiter open for the real acceptance or ``rejectionReason``.
     - ``remove`` resolves ``true`` on the matching non-rejected
       ``automation/removed`` (removing from ``this.entries`` and calling
       ``onChanged`` only on that confirmed Host broadcast).
     - On ``rejectionReason``, timeout (``ackTimeoutMs``, default ``5000``), or
       ``detach()``, the pending write rejects with an actionable error and
       ``this.entries`` remains untouched (zero false success, zero phantom
       state).
   * ``schedule(req)`` stamps ``_meta['jarvis.workspace'] = this.workspaceKey``
     (requiring a configured ``workspaceKey``), sets ``enabled: true`` for
     scheduled chats, uses ``req.resource`` / ``req.creationId`` when provided
     (falling back to a generated UUID), and dispatches
     ``automation/createRequested`` with **top-level** ``{ type: 'automation/createRequested', resource, definition }``
     (matching installed VS Code ``1.150.0`` ``_handleCreate(e, t)``, which
     reads ``e.resource`` and ``e.definition`` at the action root, NOT nested
     under an ``automation`` wrapper; only inbound ``automation/set``
     broadcasts carry ``{ automation }``).
   * ``schedule`` also resolves the agent of the Actor (``REQ_COM_AUTOMATIONS``
     AC-7) before it dispatches. The adapter takes one more constructor
     dependency, ``resolveAgent(session: string, actor: string):
     Promise<string | undefined>``, which the client wires to the lookup that
     ``queue()`` uses (``findAgent`` of ``MessagePath``: the ``customizations``
     of the session snapshot, waiting up to three seconds for an existing
     session; ``DES_COM_INJECT`` *Agent*). The adapter keeps no lookup of its
     own. The result is written as ``definition.message.agent = { uri }`` next
     to ``text`` and ``origin``. When the resolver returns nothing or throws, the
     key is omitted and one warning names the Actor and the missing
     ``description``; the automation is still created. The interface of
     ``ScheduleAutomationRequest`` and ``JarvisAutomationTarget`` does not
     change, so Reminders and Heartbeats need no change.
   * ``update(resourceOrId, changes)`` resolves only within workspace-owned
     entries in ``this.entries``, preserves ``_meta['vscode.scheduledChat']``
     unchanged when ``changes._meta`` is supplied, dispatches
     ``automation/updateRequested`` with ``{ resource, changes }``, and returns
     the canonical Host entry from the resulting ``automation/set``.
   * ``remove(resourceOrId)`` resolves only within workspace-owned entries in
     ``this.entries`` (returning ``false`` if not present) and awaits the
     confirmed non-rejected ``automation/removed`` broadcast.

   **Phased delivery constraint:** Goal 1 (this adapter + Reminders + Actors
   tree ``Automations`` node) MUST be implemented, tested, and committed before
   Goal 2 (Heartbeats on this same ``AhpAutomationsPort`` + retiring
   ``heartbeat.ts``) starts.

   **Acceptance Criteria:**

   * AC-1: ``parseAutomationEntry`` parses real host wire payloads
     (``automation/set``, snapshot ``entries``, ``runs[].lifecycle.status``)
     and ignores non-Jarvis automations.
   * AC-2: ``schedule`` dispatches ``automation/createRequested`` with
     top-level ``resource`` and ``definition`` (never nested under
     ``automation``), ``oneTime`` trigger, ``origin.kind: 'automation'``,
     ``_meta['vscode.scheduledChat'].conversation``, Jarvis preamble +
     metadata, and ``message.agent`` when the agent of the Actor is listed
     (otherwise one warning and no key); ``update`` dispatches ``automation/updateRequested`` with
     top-level ``resource`` and ``changes``; ``remove`` dispatches
     ``automation/removed`` with top-level ``resource``.
   * AC-3: ``onCompleted`` fires at most once per ``resource`` when
     ``runs[].lifecycle.status === 'completed'``.
   * AC-4: When disconnected or when ``subscribe('ahp-automations://')`` is
     rejected, ``list()`` returns ``[]`` without error and ``schedule()`` /
     ``remove()`` reject with a clear error message.

