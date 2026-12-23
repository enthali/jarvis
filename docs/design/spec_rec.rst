Recording Design Specifications
================================

.. note::
   The recorder records the speech of a meeting from the microphone and the speaker
   output on Windows, recognises it on the user's computer and writes the transcript
   into the Actor's folder. The specs run from the audio source to the message to the
   Actor; ``SPEC_REC_SESSION`` owns the lifecycle that connects them. Assumptions that
   are not proven yet are marked **Verify first**; the Dev Engineer works through them
   in the first implementation step and comes back to the System Designer if one fails.

.. spec:: Recording Settings in package.json
   :id: SPEC_REC_SETTINGS
   :status: implemented
   :details: REQ_REC_ENABLE; REQ_REC_DISPATCH

   **Description:**
   The "Jarvis Recorder" settings group of ``package.json`` holds two settings. The
   ``jarvis.recording.whisperPath`` setting no longer exists.

   **package.json** (inside ``contributes.configuration``):

   .. code-block:: json

      {
        "title": "Jarvis Recorder",
        "properties": {
          "jarvis.recording.enabled": {
            "type": "boolean",
            "default": false,
            "description": "Enable the meeting recording feature (Windows only). Offers a start action on the Actors in the ACTORS view."
          },
          "jarvis.recording.deferNotification": {
            "type": "boolean",
            "default": false,
            "description": "Defer notifying the Actor after a recording ends. Completed recordings are kept in a pending list until you trigger Notify Actor."
          }
        }
      }

   **Legacy job:** the earlier recorder registered the persistent heartbeat job
   ``Jarvis: Check Transcripts`` (``SPEC_ENG_HEARTBEAT_JOBAPI``: jobs survive restart and
   uninstall). On activation the recorder calls
   ``api.unregisterJob('Jarvis: Check Transcripts')`` once per activation; it is a no-op when
   the job is absent, and an error from the call is logged and does not stop the activation.
   Without it, an upgraded installation would call the removed command
   ``jarvis.checkTranscripts`` every scan interval.

   **Acceptance Criteria:**

   * AC-1: The "Jarvis Recorder" group contributes exactly ``jarvis.recording.enabled``
     (boolean, default ``false``) and ``jarvis.recording.deferNotification`` (boolean, default
     ``false``), nothing else.
   * AC-2: No setting, command, menu or job named after the Whisper pipeline is contributed
     or registered; the legacy job is unregistered on activation.
   * AC-3: ``jarvis.recording.enabled`` gates only the start (``SPEC_REC_BUTTON`` ``when``
     clauses and the guard in ``SPEC_REC_SESSION``); no code reads it to stop a running
     recording or discard pending notifications.
   * AC-4: ``jarvis.recording.deferNotification`` is read when a recording ends
     (``SPEC_REC_SESSION`` step 5); toggling it does not alter already-recorded pending
     notifications.


.. spec:: Start and Show Actions on the Actors
   :id: SPEC_REC_BUTTON
   :status: implemented
   :details: REQ_REC_BUTTON; REQ_REC_ENABLE; REQ_REC_DISPATCH; REQ_REC_LIVEVIEW; REQ_ENG_ACTORMARK
   :links: SPEC_ENG_ACTORMARK; SPEC_ACTOR_FILES

   **Description:**
   Four commands and their menu entries in ``package.json``; the handlers are registered in
   ``extension.ts`` and call ``SPEC_REC_SESSION``, ``SPEC_REC_LIVEVIEW`` and
   ``SPEC_REC_DISPATCH``. There is no stop command: a recording is ended only in the
   transcript view (``SPEC_REC_LIVEVIEW``).

   **Commands** (``contributes.commands``):

   .. code-block:: json

      { "command": "jarvis.startRecording",           "title": "Jarvis: Start Recording",                 "icon": "$(circle-outline)" },
      { "command": "jarvis.showRecording",            "title": "Jarvis: Show Running Recording",          "icon": "$(circle-filled)" },
      { "command": "jarvis.notifyPendingRecording",   "title": "Jarvis: Notify Actor",                    "icon": "$(bell)" },
      { "command": "jarvis.openTranscriptInRecorder", "title": "Jarvis: Open Transcript in Recorder View", "icon": "$(open-preview)" }

   **Menus:**

   .. code-block:: json

      "commandPalette": [
        { "command": "jarvis.startRecording",           "when": "config.jarvis.recording.enabled == true" },
        { "command": "jarvis.showRecording",            "when": "false" },
        { "command": "jarvis.notifyPendingRecording",   "when": "config.jarvis.recording.enabled == true || jarvis.recordingPending == true" },
        { "command": "jarvis.openTranscriptInRecorder", "when": "config.jarvis.recording.enabled == true || jarvis.recordingPending == true" }
      ],
      "view/item/context": [
        {
          "command": "jarvis.startRecording",
          "when": "view == jarvisActors && viewItem == jarvisActor && config.jarvis.recording.enabled == true && jarvis.recordingRunning != true",
          "group": "inline"
        },
        {
          "command": "jarvis.showRecording",
          "when": "view == jarvisActors && viewItem == jarvisActor && jarvis.recordingRunning == true",
          "group": "inline"
        },
        {
          "command": "jarvis.openTranscriptInRecorder",
          "when": "view == jarvisActors && viewItem == jarvisActorFile:transcript",
          "group": "open"
        }
      ],
      "explorer/context": [
        {
          "command": "jarvis.openTranscriptInRecorder",
          "when": "resourceExtname == .txt && resourcePath =~ /[\\\\/]transcripts[\\\\/]/i",
          "group": "navigation"
        }
      ],
      "editor/title": [
        {
          "command": "jarvis.openTranscriptInRecorder",
          "when": "resourceExtname == .txt && resourcePath =~ /[\\\\/]transcripts[\\\\/]/i",
          "group": "navigation"
        }
      ]

   ``viewItem == jarvisActor`` is the context value the core gives every Actor node
   (``SPEC_ACTOR_TREE``), and ``viewItem == jarvisActorFile:transcript`` is the context value
   the core gives transcript file nodes in ``jarvisActors`` (``SPEC_ACTOR_FILES`` — custom
   TreeView ``view/item/context`` menus expose ``view`` and ``viewItem``, not
   ``resourceExtname``/``resourcePath``); the ``showRecording`` entry has no ``config`` condition, so
   switching the setting off does not take the way back to a running recording
   (``REQ_REC_ENABLE`` AC-5). Likewise, ``notifyPendingRecording`` and
   ``openTranscriptInRecorder`` stay available in the Command Palette while
   ``jarvis.recordingPending == true`` even if recording is switched off. The palette entry
   for ``startRecording`` stays visible while a recording runs so that the warning of
   ``REQ_REC_BUTTON`` AC-5 can be reached.

   **Context keys:**

   * ``jarvis.recordingRunning`` (boolean) is set with ``executeCommand('setContext', ...)``
     by ``SPEC_REC_SESSION``: ``true`` from ``running`` until ``idle`` (including ``finishing``).
   * ``jarvis.recordingPending`` (boolean) is set with ``executeCommand('setContext', ...)``
     on activation and on every change of the pending store (``SPEC_REC_DISPATCH``): ``true``
     while at least one pending recording exists, ``false`` otherwise.

   **Handlers:**

   .. code-block:: typescript

      // jarvis.startRecording(node?: { kind: 'actor'; id: string })
      const actors = api.listActors();
      const actor = node
          ? actors.find(a => a.id === node.id)
          : await pickActor(actors);          // QuickPick: label = name, description = summary, sorted by name
      if (!actor) { return; }                // palette pick cancelled, or the node vanished
      await session.start(actor);

      // jarvis.showRecording()
      liveView.show();

      // jarvis.notifyPendingRecording()
      await openNotifyOverview();            // SPEC_REC_DISPATCH

      // jarvis.openTranscriptInRecorder(target?: vscode.Uri | string | { filePath: string })
      await openTranscriptInRecorder(target); // SPEC_REC_LIVEVIEW (view/item/context passes ActorFileNode { filePath })

   The title of a command is static, so the hover action cannot name the Actor that is
   being recorded; the red circle marks it (below).

   **Red circle:** while the session is ``running`` or ``finishing``,
   ``SPEC_REC_SESSION`` holds ``api.markActor(actor.id, new vscode.ThemeIcon('circle-filled',
   new vscode.ThemeColor('charts.red')))``. When ``api.markActor`` does not exist (an older
   core), the mark is skipped and the rest works.

   **Acceptance Criteria:**

   * AC-1: The manifest contributes exactly the four commands above and no stop command.
   * AC-2: The inline start action shows on Actor nodes only when the setting is ``true`` and
     no recording is running (``REQ_REC_BUTTON`` AC-1).
   * AC-3: The inline show action shows on Actor nodes whenever a recording is running, with
     no condition on the setting (``REQ_REC_BUTTON`` AC-4).
   * AC-4: The Command Palette offers ``jarvis.startRecording`` when the setting is ``true``;
     it asks for the Actor, and cancelling starts nothing (``REQ_REC_BUTTON`` AC-2).
   * AC-5: The target Actor is looked up by ``id`` in ``api.listActors()``.
   * AC-6: The red circle is set through ``markActor`` while a recording is running or
     finishing and removed afterwards (``REQ_REC_BUTTON`` AC-3).
   * AC-7: The Command Palette offers ``jarvis.notifyPendingRecording`` and
     ``jarvis.openTranscriptInRecorder`` when ``jarvis.recording.enabled`` is ``true`` or
     ``jarvis.recordingPending`` is ``true``.
   * AC-8: Explorer context, Editor title, and Jarvis Actor file tree
     (``view == jarvisActors && viewItem == jarvisActorFile:transcript``) menus offer
     ``jarvis.openTranscriptInRecorder`` on ``.txt`` transcript files under a ``transcripts``
     folder, and the handler resolves ``vscode.Uri``, ``string``, and ``{ filePath: string }``
     targets.


.. spec:: StatusBar Recording Timer
   :id: SPEC_REC_STATUSBAR
   :status: implemented
   :details: REQ_REC_STATUSBAR; REQ_REC_DISPATCH

   **Description:**
   Two StatusBar items, owned by ``extension.ts``: one driven by ``SPEC_REC_SESSION`` for a
   running recording, and a separate one driven by ``PendingNotificationStore``
   (``SPEC_REC_DISPATCH``) for pending deferred notifications.

   .. code-block:: typescript

      const recordingItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 10);
      recordingItem.command = 'jarvis.showRecording';
      recordingItem.tooltip = 'Show the running recording (view or stop)';

      // text, refreshed once a second while the item is visible:
      //   running:    `🔴 ${actor.name} — ${formatElapsed(now - startedAt)}`
      //   finishing:  `🔴 ${actor.name} — ${formatElapsed(endedAt - startedAt)} · finishing`

      const pendingItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 9);
      pendingItem.command = 'jarvis.notifyPendingRecording';
      // visible iff pendingStore.count > 0 (refreshed on activation and on pendingStore.onDidChange):
      //   text:    `$(bell) Recorder: ${count} pending`
      //   tooltip: count === 1
      //            ? 'Jarvis Recorder: 1 pending Actor notification — click to open overview'
      //            : `Jarvis Recorder: ${count} pending Actor notifications — click to open overview`

   The running-recording item is shown from ``running`` until ``idle`` and hidden otherwise.
   The pending item is shown whenever ``pendingStore.count > 0`` and hidden when ``0``,
   independent of whether a recording is running or ``jarvis.recording.enabled`` is ``false``.

   **Elapsed time format:** ``formatElapsed(ms)`` in ``session.ts`` returns ``MM:SS`` below one
   hour and ``H:MM:SS`` from one hour. The transcript view receives the formatted string from
   the host (``SPEC_REC_LIVEVIEW``), so both places use this one function
   (``REQ_REC_STATUSBAR`` AC-2).

   **Acceptance Criteria:**

   * AC-1: The running-recording item is visible exactly while the session is ``running`` or ``finishing``.
   * AC-2: The running-recording text shows a red circle, the Actor name and the elapsed time; the time stops
     counting when the end begins.
   * AC-3: The running-recording text is refreshed on every tick of the session timer (``SPEC_REC_SESSION``, one
     second).
   * AC-4: Clicking the running-recording item executes ``jarvis.showRecording``, which brings
     the active recording's tab forward and focuses it so the stop control is reachable; it
     never ends the recording.
   * AC-5: The pending item is visible if and only if ``pendingStore.count > 0``, independent of
     whether a recording is running or ``jarvis.recording.enabled`` is ``false``
     (``REQ_REC_STATUSBAR`` AC-5, AC-6).
   * AC-6: The pending item text displays ``$(bell) Recorder: <N> pending`` with a tooltip
     naming Jarvis Recorder, the count, and the pending overview.
   * AC-7: Clicking the pending item executes ``jarvis.notifyPendingRecording``
     (``REQ_REC_STATUSBAR`` AC-7).


.. spec:: Recording Session
   :id: SPEC_REC_SESSION
   :status: implemented
   :details: REQ_REC_BUTTON; REQ_REC_ENABLE; REQ_REC_FAILURE; REQ_REC_LIVEVIEW; REQ_REC_SPEECH; REQ_REC_DISPATCH; REQ_REC_TRANSCRIPTFILE
   :links: SPEC_REC_TRANSCRIPTFILE

   **Description:**
   ``src/session.ts`` holds ``RecordingSession``: the one object that knows whether a
   recording exists and connects capture, engine, transcript file, view and message.
   ``extension.ts`` only wires commands, the StatusBar item and the view to it.

   .. code-block:: typescript

      type RecordingState = 'idle' | 'starting' | 'running' | 'finishing';
      type EndReason = 'user' | 'breakdown' | 'shutdown';

      class RecordingSession {
          readonly onDidChange: vscode.Event<void>;
          get state(): RecordingState;
          get actor(): RecordedActor | undefined;
          get startedAt(): number | undefined;   // Date.now() when 'running' began
          get endedAt(): number | undefined;     // Date.now() when 'finishing' began
          get text(): string;                    // everything recognised so far (for the view)
          get words(): number;
          get lastPendingId(): string | undefined; // pending entry ID when ended in deferred mode

          start(actor: RecordedActor): Promise<void>;
          end(reason: EndReason): Promise<void>;
      }

      export function formatElapsed(ms: number): string;   // SPEC_REC_STATUSBAR

   **States:** ``idle`` → ``starting`` → ``running`` → ``finishing`` → ``idle``. A start is
   accepted only in ``idle``. A recording counts as *running* from ``running`` until it is
   ``idle`` again, so ``finishing`` belongs to it: the red circle, the StatusBar item and the
   view stay, a second start is refused, and the end button has no effect
   (``REQ_REC_BUTTON`` AC-5, ``REQ_REC_LIVEVIEW`` AC-7).

   **``end`` by state** (the promise it returns always resolves when the session is ``idle``):

   * ``idle``: nothing to do.
   * ``starting``: only ``'shutdown'`` acts: it cancels the start (below). ``'user'`` is ignored
     (the end button does not exist yet); ``'breakdown'`` is not used while starting, a failure
     then goes through *fail*.
   * ``running``: starts the end sequence below.
   * ``finishing``: no second sequence is started; the call returns the promise of the
     sequence in progress. ``'shutdown'`` additionally ends the wait of step 3 of that
     sequence at once; a repeated shutdown changes nothing.

   **``start(actor)``** (every step that fails goes to *fail* below; the transcript file is
   created as late as possible and *fail* discards it, so a failed start leaves none):

   1. Guard: ``jarvis.recording.enabled`` is ``true``; otherwise show an information message
      and return (a keybinding can call the command although the menus hide it). Guard: state
      is ``idle``; otherwise ``showWarningMessage('A recording is already running for
      <actor>.')`` and return (``REQ_REC_BUTTON`` AC-5). State → ``starting``.
   2. Platform: ``process.platform === 'win32'``, otherwise fail with "Recording works on
      Windows only." (``REQ_REC_SPEECH`` AC-7).
   3. ``components.ensure()`` (``SPEC_REC_COMPONENTS``), with progress; failure → fail.
   4. ``engine.start()`` (``SPEC_REC_ENGINE``): model located and loaded, live session
      started; failure → fail with its reason. The engine needs 4 to 10 seconds to be ready; a
      window progress "Jarvis Recorder: starting speech recognition" covers that time.
   5. ``capture.start()`` (``SPEC_REC_CAPTURE``): both sources missing → fail. One source
      missing → ``showWarningMessage`` naming it, for example "Speaker output could not be
      captured; recording continues with the microphone." (``REQ_REC_SPEECH`` AC-1).
   6. ``transcriptFile.create(actor)`` (``SPEC_REC_TRANSCRIPTFILE``); failure → fail.
   7. Wire ``capture`` data into ``engine.push``, ``engine`` text into ``transcriptFile.append``
      and the view. State → ``running``; ``startedAt = Date.now()``;
      ``setContext('jarvis.recordingRunning', true)``; set the mark (``SPEC_REC_BUTTON``); show
      the StatusBar item; open the view with focus kept (``SPEC_REC_LIVEVIEW``); start the log
      timer (``LOG_INTERVAL_MS``) and the tick timer (``TICK_MS = 1000``). The session owns both
      timers and stops them at ``idle``. Every tick fires ``onDidChange``; the StatusBar item
      and the view take the elapsed time from the session. A failure in this step goes to
      *fail*.

   **Failures during the start (cancellation):** the session subscribes to the failure events
   of a component when it creates it, before it awaits the component's start: the engine's
   ``onFailure``, the failure, loss and exit events of the capture helper
   (``SPEC_REC_CAPTURE``) and write errors of the transcript file. The first failure while the
   state is ``starting`` cancels the start: its reason is kept, the components that already run
   are stopped (which settles their pending awaits), and each step checks after its await
   whether the start was cancelled and then goes to *fail*. A component whose start completes
   after the cancellation is stopped at once. The same events while ``running`` are a
   breakdown. A start that waits on a component that never answers fails by timeout: the
   engine after 60 seconds (``SPEC_REC_ENGINE``), the capture helper after
   ``CAPTURE_READY_TIMEOUT_MS = 15000`` (``SPEC_REC_CAPTURE``). There is no watchdog while
   ``running`` (D-26).

   **fail(reason):** idempotent; stop what was started (capture, engine); a transcript file
   created in step 6 is closed and deleted (``transcriptFile.discard()``);
   ``showErrorMessage('Recording not started: <reason>')``, state → ``idle``. A cancellation by
   shutdown is silent: no message, no file, no notice to the Actor.

   **``end(reason)``** in ``running`` (one sequence for all three reasons; the other states
   are covered above):

   1. State → ``finishing``; ``endedAt = Date.now()``; tell the view and the StatusBar.
   2. ``capture.stop()``; the remaining chunks go to the engine.
   3. ``engine.finish()`` and wait for the final result. The wait has a deadline of
      ``FINISH_TIMEOUT_MS = 20000`` from the start of the step and ends earlier when the
      engine has failed or a shutdown arrives. A sequence started by ``'shutdown'`` does not
      wait at all, and a shutdown during the wait leaves it at once; in both cases the
      step ends with ``engine.dispose()``, so no further recognition result is awaited or
      used (D-56).
   4. ``transcriptFile.close()``.
   5. Dispatch or defer (``SPEC_REC_DISPATCH``): if ``ports.isDeferred()`` is ``false``
      (default), send one message to the Actor, whatever the reason. If ``ports.isDeferred()``
      is ``true``, send nothing; instead call ``ports.addPending({ actorId: actor.id,
      actorName: actor.name, transcriptPath: file.path, startedAt })`` and record the returned
      entry ID on ``lastPendingId`` (cleared when a new recording starts).
   6. Remove the mark, ``setContext('jarvis.recordingRunning', false)``, hide the StatusBar
      item, stop both timers, tell the view it is done (carrying ``lastPendingId`` when
      deferred), state → ``idle``.

   Steps 2 to 5 are each guarded: an error is logged and the sequence goes on. Step 6 runs in
   a ``finally``, so the session always returns to ``idle``, for example when ``sendMessage``
   throws for an ambiguous Actor name.

   **Breakdown:** the engine fails (``SPEC_REC_ENGINE``), the capture process exits or loses
   both sources (``SPEC_REC_CAPTURE``), or the transcript file cannot be written
   (``SPEC_REC_TRANSCRIPTFILE``). The first of these calls
   ``showErrorMessage('Recording ended: <reason>. What was recognised so far is saved in
   <path>.')`` and then ``end('breakdown')``. There is no watchdog for a silent stall; the word
   count in the view shows it (D-26).

   **Shutdown:** close means exit (D-56). ``deactivate()`` sets ``shuttingDown`` and awaits
   ``end('shutdown')``, whatever the state: ``starting`` is cancelled silently, ``running``
   runs the end sequence without the wait of step 3, ``finishing`` joins the sequence in
   progress and ends its wait at once, ``idle`` returns at once. No timer or time budget
   exists for it. What follows the wait are the local operations of steps 4 and 5: the file
   is closed, and then in automatic mode the message is attempted while in deferred mode no
   message is sent and persisting the pending entry is attempted. ``deactivate()`` does not
   return before they are done, but VS Code may end the host earlier, so neither the message
   nor the pending-entry write is guaranteed. The text the engine has delivered is handed to
   the write queue of the transcript file as it arrives (``SPEC_REC_TRANSCRIPTFILE``) and step
   4 waits for that queue, as it does after a normal end; no extra wait is added. A host exit
   before the queue is empty loses the text still in it, as it loses audio still on its way
   and results not yet delivered. Saving is therefore best effort: the transcript may lack its
   last words and more, and the 20-second promises do not apply (``REQ_REC_BUTTON`` AC-6). The
   order stays close, dispatch/defer, because both need the closed file. Closing the view
   during shutdown raises no question (``SPEC_REC_LIVEVIEW``).

   **Word count:** a word is a run of non-whitespace characters in the text the engine
   delivered; the count is kept across delta boundaries (a delta may end inside a word). Time
   marks written by the transcript file are not counted. ``text`` holds everything written
   to the file, marks included, as returned by ``transcriptFile.append``.

   **Log:** the ``Jarvis Recorder`` log channel gets start and end lines (reason, path) and
   every ``LOG_INTERVAL_MS = 10000`` a line ``[Recording] words=<n>``. The recognised text is
   never logged (``REQ_REC_SPEECH`` AC-6).

   **Acceptance Criteria:**

   * AC-1: ``RecordingSession`` has the four states above; ``start`` is accepted only in
     ``idle``; ``end`` acts by state as described, and a second end sequence never starts.
   * AC-2: The start steps run in the order above; a failing step stops what was started,
     discards a transcript file already created, and shows the reason, so a failed start
     leaves no file (``REQ_REC_FAILURE`` AC-1, ``REQ_REC_TRANSCRIPTFILE`` AC-2).
   * AC-3: ``jarvis.recordingRunning`` is ``true`` from ``running`` until ``idle`` and ``false``
     otherwise; the mark and the StatusBar item follow the same span.
   * AC-4: ``end`` runs one sequence for ``user``, ``breakdown`` and ``shutdown``. In automatic
     mode the Actor is notified once after the file is closed (``REQ_REC_DISPATCH`` AC-2),
     also after a breakdown (``REQ_REC_FAILURE`` AC-4); at shutdown the message is attempted
     without a guarantee (``REQ_REC_BUTTON`` AC-6). In deferred mode no message is sent and
     the recording is added to the pending store after the file is closed (``REQ_REC_DISPATCH``
     AC-3); at shutdown no message is sent and persisting the pending entry is best-effort.
   * AC-5: A breakdown shows an error at once and keeps the text recognised so far
     (``REQ_REC_FAILURE`` AC-2, AC-3). Losing both audio sources and a failed file write count
     as breakdowns.
   * AC-6: The first-start preparation shows progress (``REQ_REC_SPEECH`` AC-8).
   * AC-7: The log holds the word count every 10 seconds and never the recognised text.
   * AC-8: ``formatElapsed`` is the only elapsed-time formatter.
   * AC-9: The session owns the one-second tick timer from ``running`` to ``idle``; the
     StatusBar item and the view are refreshed from it (``REQ_REC_STATUSBAR`` AC-3).
   * AC-10: ``end`` always reaches ``idle``: an error in a step is logged, the later steps still
     run, and the cleanup of step 6 is in a ``finally``.
   * AC-11: A second ``end`` while ``finishing`` returns the promise of the sequence in
     progress. A shutdown during ``finishing`` ends the remaining wait at once (a repeated
     shutdown changes nothing), and ``deactivate()`` awaits the completion: file closed and
     message attempted.
   * AC-12: A failure of the engine, the capture helper or the transcript file during
     ``starting`` cancels the start (components stopped, file discarded, error shown,
     ``idle``); a component that finishes starting after the cancellation is stopped at once.
   * AC-13: A shutdown during ``starting`` cancels the start silently: no error, no file, no
     message.
   * AC-14: A shutdown during ``running`` runs the end sequence without the wait for the final
     result: the engine is disposed, the file is closed after the queued writes (the text
     received so far, best effort), and in automatic mode the message is attempted while in
     deferred mode no message is sent and persisting the pending entry is attempted.

   **Verify first:** whether ``deactivate()`` returns in time for steps 4 and 5 (local file
   and message operations, no wait) on a normal window close and on a reload.


.. spec:: Audio Capture Helper
   :id: SPEC_REC_CAPTURE
   :status: approved
   :details: REQ_REC_SPEECH; REQ_REC_FAILURE

   **Description:**
   ``src/capture.ts`` starts a PowerShell helper, ``resources/capture.ps1`` (a script with an
   embedded C# type compiled with ``Add-Type`` in memory), that opens the default microphone
   and the default speaker output (WASAPI loopback) and writes one mixed stream. The script
   ships in the VSIX: ``packages/recorder/.vscodeignore`` does not exclude ``resources/``.

   **Process:** ``spawn(shell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
   '-File', scriptPath], { windowsHide: true })``; ``shell`` is ``pwsh`` when it is found on
   ``PATH``, otherwise ``powershell`` (PowerShell 7 or newer is recommended in the README;
   5.1 is not verified).

   **Contract:**

   * ``stdout``: raw PCM, 16-bit little endian, mono, 16 kHz, continuous, in blocks of 4096
     samples (8192 bytes). Both sources are converted to mono at 16 kHz, summed and
     clipped. The loopback delivers no data during silence, so the helper fills its share
     with zeros and keeps the stream running on its own clock.
   * ``stderr``: one JSON object per line.
     ``{"event":"ready","mic":true,"speaker":false}`` once, after both sources were tried;
     ``{"event":"source","name":"mic"|"speaker","state":"lost"}`` when one source fails
     later; ``{"event":"error","message":"..."}``.
   * ``stdin``: closing it asks the helper to stop; it writes the last block and exits with
     code 0. The parent kills the process after 2 seconds if it has not exited.

   **Parent behaviour:** ``ready`` with both sources ``false`` is a failed start, and so is the
   absence of ``ready`` within ``CAPTURE_READY_TIMEOUT_MS = 15000`` (the helper is killed; start-up
   was measured at 1.2 to 3.3 s). ``ready``
   with one ``false``, or a later ``lost`` for one source, produces the warning of
   ``SPEC_REC_SESSION`` step 5 and the recording goes on. ``lost`` for the second source, an
   ``error`` event, or an exit before the stop was asked for is a breakdown. The parent
   forwards ``stdout`` chunks to the engine and keeps nothing.

   **Acceptance Criteria:**

   * AC-1: The helper writes only the stream above to ``stdout``; neither the helper nor the
     parent writes audio to disk (``REQ_REC_SPEECH`` AC-3).
   * AC-2: A missing source is reported in ``ready`` or as ``lost`` and does not stop the
     helper while the other source works (``REQ_REC_SPEECH`` AC-1).
   * AC-3: Stopping is done by closing ``stdin``; a helper that does not exit within 2 seconds
     is killed.
   * AC-4: An exit that was not asked for, or the loss of both sources, is a breakdown
     (``REQ_REC_FAILURE`` AC-2).
   * AC-5: A helper that sends no ``ready`` within 15 seconds fails the start. Its failure,
     loss and exit events reach the session from the moment the helper is created
     (``SPEC_REC_SESSION``, failures during the start).

   **Verify first:** mixing and resampling (sources arrive as 48 kHz, 2 or 4 channels, float),
   the silence fill, and that the script runs under ``pwsh`` and ``powershell`` with the
   corporate AppLocker and language-mode rules.


.. spec:: Recognition Engine in a Child Process
   :id: SPEC_REC_ENGINE
   :status: approved
   :details: REQ_REC_SPEECH; REQ_REC_FAILURE

   **Description:**
   The recognition runs in the Foundry Local SDK, the same engine as VS Code's built-in voice
   input (user decision), in a child process of the extension host: run in the host the SDK
   stalls the event loop by up to 0.3 s (0.09 s measured with the child process), the loaded
   model takes about 1 GB of memory (0.8 GB resident set in Research's run, 1.06 GB working
   set in the Dev Engineer's 75-second run), which is better kept out of the host, and a crash in
   the host would take every extension down. The rest of the recorder sees only this
   interface, so running the engine in the host stays a fallback:

   .. code-block:: typescript

      interface TranscriptionEngine {
          start(): Promise<void>;               // model loaded, live session started
          push(chunk: Uint8Array): void;        // PCM16 LE mono 16 kHz
          finish(): Promise<void>;              // flush; resolves when the final result is in
          dispose(): void;                      // kill the worker; no failure; a pending finish() resolves
          readonly onText: vscode.Event<string>;     // text deltas as they arrive
          readonly onFailure: vscode.Event<string>;  // reason, fired at most once
          readonly failure: string | undefined;      // the reason once raised, for a check after an await
      }

   **Worker:** ``src/engineWorker.ts``, bundled as a second esbuild entry to
   ``out/engineWorker.js``. It is started with ``child_process.fork(workerPath, [], { env: {
   ...process.env, ELECTRON_RUN_AS_NODE: '1', ORT_TELEMETRY_DISABLED: '1' }, serialization:
   'advanced', stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })``. The SDK is not bundled: the worker
   loads it from the directory of ``SPEC_REC_COMPONENTS`` with a dynamic ``import()`` of
   ``file://<sdkDir>/dist/index.js``; the package is ESM-only, so ``require`` does not work.

   **IPC messages:**

   * parent → worker: ``{ t: 'init', sdkDir, modelDir, language: 'auto' }``,
     ``{ t: 'audio', data: Uint8Array }``, ``{ t: 'finish' }``.
   * worker → parent: ``{ t: 'ready' }``, ``{ t: 'text', delta }``, ``{ t: 'final', text }``,
     ``{ t: 'error', message }``.

   **Worker flow** (SDK 2.1.0; the calls are taken from the SDK's README and from its own
   tests, ``sdk_v2/js/test/audio-session.test.ts``, which stream PCM through an ``AudioSession``
   with a Nemotron streaming model; read, not run by us):
   ``FoundryLocalManager.create({ appName: 'jarvis-recorder', modelCacheDir,
   disableNonessentialTelemetry: true })`` with ``modelCacheDir = <globalStorage>/foundry-local/cache``
   (our own folder, which the worker derives as ``<dirname(sdkDir)>/cache`` instead of
   receiving it in ``init``: the registration persists there, so nothing is written into VS
   Code's cache); ``manager.getCatalog(CatalogType.Local)``; ``getModelVariant(id)``, and only when
   the model is not registered yet ``registerModel(<modelDir>/Microsoft/
   nemotron-3.5-asr-streaming-0.6b-generic-cpu-3/v3, id, metadata)`` where ``id`` has the form
   ``<name>:<version>`` (``nemotron-3.5-asr-streaming-0.6b-generic-cpu:3``) and ``metadata`` is a
   ``MutableModelInfo`` with the task ``automatic-speech-recognition`` (and, as in Research's
   run, ``DisplayName`` and ``ModelType: 'nemotron_speech'``); a second registration throws
   "already registered". Then ``model.load()`` (the model is loaded in place, not copied).
   The public catalog is never asked for models, so no network is used.

   **Live session** (``AudioSession``): ``new AudioSession(model)`` (the model must carry the
   task above); a ``Request`` holding ``Item.audioDescriptor('pcm', 16000, 1)`` and one
   ``ItemQueue``, with the option ``additionalOptions: { language: 'auto' }``;
   ``stream = session.processStreamingRequest(request)``, started at once; then ``ready`` is
   sent. Each audio chunk from the parent is pushed with ``queue.push(Item.bytes(copy))``, a
   copy of its own and not a view. Every ``speechSegment`` item of the stream is forwarded as
   ``text`` (its ``text``). On ``finish``: ``queue.markFinished()``, drain the stream, ``await
   stream.response`` (a ``speechResult`` with the aggregated text), send ``final``, then
   dispose queue, session and manager.

   **Choice of API:** ``AudioSession`` is the target. The older
   ``createAudioClient().createLiveTranscriptionSession()`` is marked deprecated in 2.1.0
   (removal announced for the end of 2026) and is only the fallback. The removal does not
   reach us while the version is pinned in the manifest (``SPEC_REC_COMPONENTS``); it matters
   at the next version change. Research ran both in a child process on 2.1.0 (measured
   below) and both work, so the choice is settled for the Dev Engineer: ``AudioSession``,
   and the deprecated call only if ``AudioSession`` misbehaves with the real audio source
   (D-46). Only the worker contains this choice, the interface above does not change.

   **Use of results:** the file and the view receive the text of the ``speechSegment`` items
   (all measured items were of kind ``none``, that is text deltas). ``final`` only ends
   ``finish()``; its text is not used (D-35).

   **Language tags:** 2.1.0 puts tags such as ``<de-DE>`` into the text, as delta events of
   their own after pauses (3 of 133 events in a 35-second clip) and also into the aggregated
   text; 1.2.3 did not. They are left in: the text is written as the engine delivers it, and the
   Actor may use or ignore the tags (D-47). They are not reliable: on the synthetic English
   samples the tag read ``<de-DE>``.

   **Failure:** ``error``, an unexpected ``exit`` or ``disconnect`` of the worker, a rejected
   audio write, or ``init`` not answered with ``ready`` within 60 seconds raises ``onFailure``
   once and ends the engine; later ``push`` calls are ignored and ``finish()`` resolves at
   once (``REQ_REC_FAILURE`` AC-2).

   **Acceptance Criteria:**

   * AC-1: The engine runs in a child process; the extension host loads no native SDK code.
   * AC-2: At most one worker and one live session exist at a time (the SDK allows one
     session per loaded model).
   * AC-3: Audio reaches the worker only through IPC; nothing is written to disk
     (``REQ_REC_SPEECH`` AC-3).
   * AC-4: Recognition is local: the worker makes no network call for recognition
     (``REQ_REC_SPEECH`` AC-2).
   * AC-5: ``finish()`` resolves after ``final``, after a failure, after ``dispose()`` (which
     is an expected end of the worker and raises no failure), or after the timeout of
     ``SPEC_REC_SESSION``.
   * AC-6: Language is ``auto``; no language setting exists (``REQ_REC_SPEECH`` AC-5).
   * AC-7: Nothing in the path delays text beyond the engine itself: the helper writes blocks
     of 4096 samples (256 ms), the chunks are relayed and the deltas are written at once, with
     no buffering of ours. The 20-second bound of ``REQ_REC_SPEECH`` AC-4 therefore rests on the
     engine's own delay, which was measured at under 0.3 s (below).
   * AC-8: The SDK's telemetry is switched off through ``disableNonessentialTelemetry`` and
     ``ORT_TELEMETRY_DISABLED``; a minimal process-info event may still be sent (Research).
   * AC-9: The engine's text is passed on unchanged: no tag or other engine output is removed
     or interpreted. Time marks are added by the transcript file (``SPEC_REC_TRANSCRIPTFILE``).
   * AC-10: The emitted worker, ``out/engineWorker.js``, loads the SDK with a native dynamic
     ``import()`` in every supported build path (a plain compile of the package as well as the
     bundle); a compile that turns it into ``require`` is a defect. A test starts the emitted
     file and checks that it loads an ESM package from an SDK directory and reaches ``ready``,
     so that a build that cannot load the SDK fails before any manual test.
   * AC-11: A failure is kept in ``failure`` once raised, so that a check after an await, or a
     subscriber that attaches late, still sees it; the session subscribes before it calls
     ``start()`` (``SPEC_REC_SESSION``).

   **Measured** (Research, 2026-10-02: a 35-second WAV fed in real time in blocks of 4096
   samples; SDK 2.1.0; worker as a child process of the extension host started with
   ``ELECTRON_RUN_AS_NODE``; model in place from VS Code's cache): ready after 4 to 10 s; the
   child held about 0.8 GB (resident set; the Dev Engineer measured a working set of 1.06 GB in
   a 75-second live run); ``AudioSession``: text 4 to 263 ms behind the audio (median 105
   ms), end result 0.3 to 0.4 s after ``markFinished``; the deprecated call: median 44 ms, at
   most 315 ms, end 0.3 to 0.56 s; the host event loop stalled at most 0.09 s. With SDK 1.2.3 a
   killed child showed as an ``exit`` event after 0.2 s with the host unchanged.

   **Verify first:** (1) The same with the real source: the microphone and speaker helper
   (``SPEC_REC_CAPTURE``) feeding the live session, and a long recording (an hour: memory of
   the child and the delay must stay flat; only 35 seconds were measured).
   (2) That killing or crashing the child with 2.1.0 shows as ``exit`` in the parent. (3)
   Whether a ``speechSegment`` ever carries a time stamp or a kind other than ``none`` (none
   seen). (4) German and English with real
   speech: the tag read ``<de-DE>`` also for the English part of the synthetic samples, which
   says nothing about real speech; the user tests this at the end. (5) The DLL search when
   the path holds non-ANSI characters (``%APPDATA%``).


.. spec:: Speech Components
   :id: SPEC_REC_COMPONENTS
   :status: approved
   :details: REQ_REC_SPEECH; REQ_REC_FAILURE

   **Description:**
   ``src/components.ts`` makes sure that what the engine needs is on the machine, once, at
   the first start. Nothing of it is in the VSIX (``SPEC_MOD_REC_PKG`` AC-5).

   **Manifest:** ``resources/components.json`` pins the SDK version and every download: ``{ id,
   version, url, sha512, bytes, extract: [{ from, to }] }``. The three entries (Research, SDK
   2.1.0, win-x64):

   * npm ``foundry-local-sdk@2.1.0`` (tarball 34.3 MB, all platforms): extract
     ``package/dist/**``, ``package/package.json`` (the SDK reads it at import and throws without
     it) and ``package/prebuilds/win32-x64/*`` (``foundry_local_node.node``,
     ``foundry_local_preload.node``, ``foundry_local.dll``,
     ``Microsoft.Windows.AI.MachineLearning.dll``).
   * NuGet ``Microsoft.ML.OnnxRuntime@1.30.0`` (157.2 MB): extract
     ``runtimes/win-x64/native/onnxruntime.dll``.
   * NuGet ``Microsoft.ML.OnnxRuntimeGenAI.Foundry@0.17.1`` (34.8 MB): extract
     ``runtimes/win-x64/native/onnxruntime-genai.dll``.

   The two DLLs go next to ``foundry_local.dll``, into ``<target>/prebuilds/win32-x64/`` (the
   loader preloads ONNX Runtime from there; no ``libraryPath`` is needed). About 226 MB are
   downloaded once (about 30 seconds measured through the proxy) for about 39 MB on disk. Sizes
   are decimal MB. The Dev Engineer takes the SHA-512 values from the official registries when the
   manifest is written; the extension never takes a hash from the response it checks.
   Changing a version means changing the manifest.

   **``ensure()``:**

   1. Check the model first (see *Model location*): a missing model fails the start here,
      before anything is downloaded. Then the target directory
      ``<globalStorage>/foundry-local/<sdkVersion>/``: if it holds the marker file
      ``.complete`` with the hash of the manifest, return.
   2. ``vscode.window.withProgress({ location: Notification, title: 'Jarvis Recorder:
      preparing speech recognition (one-time download, about 230 MB)' })`` and report megabytes done of
      total.
   3. For each entry: download with the ``https`` module (VS Code's proxy handling applies in
      the extension host) to a temporary file; only ``https`` URLs and only the hosts
      ``registry.npmjs.org`` and ``*.nuget.org`` (including redirects, at most five); check
      the SHA-512 against the manifest; a mismatch deletes the file and fails.
   4. Extract (tar for npm, zip for NuGet) with a small bundled library or a minimal reader of
      our own (Zip64 is not needed: the packages are far below its limits); every entry path is
      resolved against the target directory and an entry that would land outside it is
      rejected.
   5. Write ``.complete``; delete the temporary files.

   **Model location:** ``modelDir`` is the cache of VS Code's dictation,
   ``<VS Code data directory>/chatDictationModels``, derived from the extension's
   ``globalStorageUri`` (three directories up, then ``chatDictationModels``). The model is
   present when the folder ``Microsoft/nemotron-3.5-asr-streaming-0.6b-generic-cpu-3/v3``
   below it holds ``genai_config.json``. If not, the start fails with: "The speech model was
   not found. Use VS Code's voice dictation once, or import the model with 'Chat: Install
   Dictation Model from Local Package...', then try again. This works only with the local
   dictation model, not with the cloud model." (D-24). The extension never downloads the model.

   **Acceptance Criteria:**

   * AC-1: Components are fetched only from the manifest and only over ``https`` from the
     allowed hosts; a file is used only after its SHA-512 matched.
   * AC-2: Extraction never writes outside the target directory.
   * AC-3: With ``.complete`` present nothing is downloaded and the start is not delayed.
   * AC-4: The first start shows download progress; a failure fails the start with the
     reason (``REQ_REC_SPEECH`` AC-8, ``REQ_REC_FAILURE`` AC-1).
   * AC-5: The model is read from the VS Code dictation cache and never downloaded or copied;
     a missing model fails the start with the message above.

   **Proven** (Research, 2026-10-02): the assembly end to end in the extension host through the
   proxy (the three downloads, extraction, loading addon and DLLs from the target directory
   without ``libraryPath``, creating the manager).

   **Verify first:** (1) The DLL search when the path holds non-ANSI characters. (2) Optional:
   whether range requests for the zip directory can avoid fetching the whole packages (would
   save about 180 MB). (3) The derivation of ``modelDir`` from ``globalStorageUri`` for a
   normal, Insiders and portable VS Code. (4) The licence of
   ``Microsoft.Windows.AI.MachineLearning.dll`` (``license.txt`` not read) and the terms of npm
   and NuGet (D-28). (5) That the registry's integrity value of 2.1.0 equals the SHA-512 in
   the manifest.


.. spec:: Transcript File
   :id: SPEC_REC_TRANSCRIPTFILE
   :status: implemented
   :details: REQ_REC_TRANSCRIPTFILE

   **Description:**
   ``src/transcriptFile.ts`` creates and writes the transcript.

   **Path:** ``<actor.folder>/transcripts/<YYYY-MM-DD_HHmmss>.txt``, local time of the
   moment the recording became ``running`` (``actor.folder`` is the absolute Actor folder of
   ``JarvisActor``). The folder is created with ``recursive``. The file is opened with the
   flag ``wx``; when it exists, the suffix ``-2``, ``-3`` and so on is added before the
   extension (at most 99) so that no file is overwritten, also after a quick restart.

   **Writing:** UTF-8 without BOM. ``append(delta, at: Date)`` returns the text it wrote (a
   time mark when one is due, then the delta) so that the view shows exactly what the file
   holds. The delta is written as it was received, without speaker labels, one write at a time
   (a promise chain): ``append`` returns without waiting for the write, and ``close()`` waits for
   the chain before it closes the handle. A failed write
   is a breakdown (``SPEC_REC_SESSION``). ``discard()`` closes the handle
   and deletes the file (used only by a failed start, ``SPEC_REC_SESSION``). The file shows in the
   Actor's Files category after the next scan (``US_ACTOR_FILES_TREE``); no code is needed for
   that.

   **Time marks:** the file object keeps ``lastMarkAt``. A mark is due when nothing was
   written yet, or when ``at - lastMarkAt >= 60000`` ms. The mark is the local time of ``at``
   as ``[HH:MM]`` (hours and minutes of ``Date`` in the local zone, two digits each) followed by a
   line break; unless it is the first text of the file, a line break comes before it. Time
   marks are written only when text arrives, so silence produces none, and a mark may fall
   inside a sentence (the engine reports no sentence boundaries). The time is the one at which
   the host received the text, 0.1 to 0.3 s after the speech. The engine gives no time
   stamps of its own.

   **Acceptance Criteria:**

   * AC-1: One file per recording at the path above; the name carries the start date and time
     (``REQ_REC_TRANSCRIPTFILE`` AC-1).
   * AC-2: An existing file is never overwritten.
   * AC-3: The file is created late in the start and a failed start discards it, so none is
     left behind; recognised text is appended while the recording runs
     (``REQ_REC_TRANSCRIPTFILE`` AC-2).
   * AC-4: A write error raises a breakdown.
   * AC-5: A time mark ``[HH:MM]`` with the local time is written before the first text and
     before the first text after each full minute since the previous mark; silence produces
     none (``REQ_REC_TRANSCRIPTFILE`` AC-4).


.. spec:: Transcript View
   :id: SPEC_REC_LIVEVIEW
   :status: approved
   :details: REQ_REC_LIVEVIEW; REQ_REC_BUTTON; REQ_REC_STATUSBAR; REQ_REC_DISPATCH

   **Description:**
   ``src/liveView.ts`` manages Recorder ``WebviewPanel`` tabs: one ``activePanel`` for a
   currently running or finishing recording, plus a map ``finishedPanels`` keyed by normalized
   transcript path for completed and reopened recordings so each recording keeps its own tab.
   The HTML, a few styles and script are generated in the host as one string; no separate
   webview build is needed.

   **Placement:** the column is ``Math.max(2, vscode.window.tabGroups.all.length)``: the
   Secondary rule of ``REQ_MSG_EDITORPLACEMENT`` AC-3 in its sense, computed here because
   the core does not export it (D-12). If that rule changes in the core, this line follows.
   Each view is a tab like any other in that group; a chat delivered there may hide it, and
   the StatusBar item or the hover action brings the active tab back. It is not excluded from
   the group count the way the flow diagram is (``REQ_MSG_EDITORPLACEMENT`` AC-11).

   **Panel:** ``createWebviewPanel('jarvis.recorder.transcript', 'Recording: <Actor> (<HH:mm>)',
   { viewColumn, preserveFocus }, { enableScripts: true })``, where ``<HH:mm>`` is the local
   start time so consecutive tabs for the same Actor are distinguishable. The page sets the
   content security policy ``default-src 'none'; style-src 'nonce-…'; script-src 'nonce-…'``.
   Text is added with ``textContent``, never as HTML, because the transcript is untrusted
   speech content.

   **Layout:** at the top a bar with the primary button ("End recording" while running,
   "Notify Actor" when finished and pending), and next to it the Actor name, the elapsed time
   (or ``—`` for a transcript reopened from disk) and the word count; below it a framed area,
   filled with the transcript, scrolled to the end after every addition. VS Code theme
   variables supply the colours.

   **Messages:**

   * view → host: ``{ type: 'ready' }`` after load, ``{ type: 'end' }`` when the button is
     pressed while running, ``{ type: 'notify', id }`` when the button is pressed in the
     deferred ``done`` state.
   * host → view: ``{ type: 'init', actor, text, words, elapsed, state, pendingId?, pending?,
     notified? }`` on ``ready`` (each finished tab keeps its own immutable snapshot so a
     re-initialized or reopened tab shows its own text and pending state),
     ``{ type: 'text', delta, words }``, ``{ type: 'tick', elapsed }`` on every tick of the
     session timer (``SPEC_REC_SESSION``; the one ``formatElapsed``),
     ``{ type: 'state', state: 'finishing' | 'done', pendingId?, pending?, notified? }``.

   **Button:** ``running``: enabled, label "End recording", press posts ``end`` and the host
   calls ``session.end('user')``. ``finishing``: disabled, label "Finishing…". ``done``:

   * When ``pendingId`` is absent (automatic mode, already notified, or dismissed):
     disabled, label "Recording ended" (or "Actor notified" when sent in this session), the
     final text stays until the user closes the view.
   * When ``pendingId`` is present and still in ``PendingNotificationStore`` (deferred mode):
     enabled, label "Notify Actor", press posts ``{ type: 'notify', id: pendingId }`` and the
     host runs single-entry notification (``SPEC_REC_DISPATCH``).
   * ``LiveView`` subscribes to ``PendingNotificationStore.onDidChange``: every open tab in
     ``finishedPanels`` whose ``pendingId`` is no longer in the store receives
     ``{ type: 'state', state: 'done', pending: false, notified: pendingStore.wasSent(id) }``
     so its button becomes disabled with label "Actor notified" (if sent) or "Recording ended"
     (if dismissed).

   **Multi-tab lifecycle & Show:**

   * ``openAtStart()`` creates a new ``activePanel`` with ``preserveFocus: true`` and never
     disposes any tab in ``finishedPanels``.
   * When the session transitions from ``finishing`` to ``idle``, ``activePanel`` is detached
     into ``finishedPanels`` (keyed by normalized ``transcriptPath``) with its final snapshot
     (``actorName``, ``text``, ``wordCount``, ``elapsed``, ``transcriptPath``, ``pendingId``),
     and ``activePanel`` is cleared to ``undefined``.
   * ``show()`` (called by ``jarvis.showRecording`` and the running StatusBar item) targets
     ``activePanel`` only (while ``session.isActive``): if ``activePanel`` exists,
     ``activePanel.reveal(undefined, false)`` brings it forward and focuses it so the "End
     recording" button is immediately reachable; otherwise it creates ``activePanel`` with
     focus. It never reveals a finished tab instead of the running recording.

   **Reopen finished recording on demand (``openFinished`` / ``jarvis.openTranscriptInRecorder``):**

   * Entry points: Explorer context menu, Editor title action, and Jarvis Actor file tree
     (``jarvisActors``) context menu on ``.txt`` files under ``transcripts/``
     (``SPEC_REC_BUTTON``, ``SPEC_ACTOR_FILES``), the inline ``Open in Recorder View`` button
     in the pending overview (``SPEC_REC_DISPATCH``), and the Command Palette command
     ``jarvis.openTranscriptInRecorder`` (which, when invoked without a target URI/path, lists
     saved ``*.txt`` transcripts across all Actors' ``transcripts/`` folders newest-first in a
     Quick Pick, marking pending ones).
   * ``openFinished(transcriptPath, actorName?)`` normalizes ``transcriptPath`` (case-insensitive
     on ``win32``). If a tab for that path is already open in ``finishedPanels``, it reveals
     and focuses that tab. Otherwise it reads the transcript file from disk (UTF-8; if missing
     or unreadable, shows an error/warning message and opens no tab), computes the word count
     with ``WordCounter``, resolves the Actor name from the matching pending entry or Actor
     folder (fallback: parent folder name), and determines ``pendingId`` **exclusively** via
     ``pendingStore.findByTranscriptPath(transcriptPath)`` (never from the transcript file
     content). It opens a new tab in ``finishedPanels`` in ``done`` state with ``Notify Actor``
     enabled if and only if a matching pending entry exists.

   **Close:** on ``onDidDispose`` of ``activePanel`` only, while the session is ``running``
   and not shutting down: ``showWarningMessage('End the recording for <Actor>?', { modal:
   true }, 'End recording', 'Keep recording')``. "End recording" calls ``session.end('user')``;
   "Keep recording" or dismissing the dialog reopens ``activePanel`` with ``show()``. Disposing
   a tab in ``finishedPanels``, or closing ``activePanel`` in ``finishing``, ``idle`` or
   during shutdown, asks nothing.

   **Acceptance Criteria:**

   * AC-1: At the start of a recording, a new active tab opens in the column above with focus
     left where it was and without replacing or closing any open finished recording tab
     (``REQ_REC_LIVEVIEW`` AC-1).
   * AC-2: The page shows the top-bar button, Actor, elapsed time and word count at the top
     and the text below, scrolled to the newest (``REQ_REC_LIVEVIEW`` AC-2, AC-3).
   * AC-3: While ``running``, the button ends the recording; in ``finishing`` it is disabled;
     in ``done`` it is disabled in automatic mode and becomes an enabled "Notify Actor" button
     in deferred mode until the recording's pending notification is sent or dismissed
     (``REQ_REC_LIVEVIEW`` AC-4, AC-7).
   * AC-4: Closing ``activePanel`` while ``running`` asks the question of ``REQ_REC_LIVEVIEW``
     AC-5; "no" reopens it. Closing any finished tab or closing during ``finishing``/shutdown
     asks nothing.
   * AC-5: ``show()`` reveals and focuses ``activePanel`` (never a finished tab) so the stop
     control is reachable and all text so far is shown (``REQ_REC_LIVEVIEW`` AC-6).
   * AC-6: Transcript text enters the page only through ``textContent``.
   * AC-7: Pressing "Notify Actor" in a finished tab sends only that recording's pending
     notification via ``SPEC_REC_DISPATCH``; notifying or dismissing that entry from any entry
     point updates all matching open finished tabs to disabled.
   * AC-8: ``openFinished`` / ``jarvis.openTranscriptInRecorder`` reopens a finished recording
     from its transcript in its own tab (or reveals it if already open) and enables
     ``Notify Actor`` if and only if ``PendingNotificationStore.findByTranscriptPath`` finds a
     matching persisted pending entry (``REQ_REC_LIVEVIEW`` AC-8).

   **Verify first:** that no close question appears, and that none blocks the exit, when VS
   Code closes or reloads the window.


.. spec:: Transcript Dispatch
   :id: SPEC_REC_DISPATCH
   :status: implemented
   :details: REQ_REC_DISPATCH
   :links: SPEC_ENG_API

   **Description:**
   ``SPEC_REC_SESSION`` ``end`` step 5 either sends one message immediately through the core
   API (``SPEC_ENG_API`` AC-8) when ``jarvis.recording.deferNotification`` is ``false``
   (default), or appends an entry to ``PendingNotificationStore`` in
   ``src/pendingNotifications.ts`` when ``true``. Nothing is polled and no job exists.

   **Message format (automatic and deferred):**

   .. code-block:: typescript

      api.sendMessage(target, 'Recorder',
          `A new meeting transcript is available: ${transcriptPath}`);

   ``target`` is ``actor.address || actor.name`` (falling back to ``actor.name`` when
   ``address`` is empty). The message holds the absolute path, not the content; the Actor
   reads the file when it wants to. The core resolves ``target`` (``SPEC_ENG_API`` AC-8): an
   ambiguous name makes it show an error and throw, which the recorder logs; the message is
   then not queued. It is delivered like any queued message, so an Actor without
   auto-delivery gets it when the user delivers it (D-22). A message or pending entry is
   created only if a transcript file was created.

   **Pending store (``src/pendingNotifications.ts``, no ``vscode`` import):**

   .. code-block:: typescript

      export interface PendingNotification {
          id: string;              // unique ID (e.g. crypto.randomUUID())
          actorId: string;         // JarvisActor.id at recording time
          actorName: string;       // JarvisActor.name at recording time
          transcriptPath: string;  // absolute path to the closed transcript file
          startedAt: number;       // epoch ms when recording became running
      }

      export interface PendingStorage {
          load(): PendingNotification[];
          save(entries: PendingNotification[]): Promise<void>;
      }

   ``extension.ts`` backs ``PendingStorage`` with ``context.workspaceState`` under key
   ``'jarvis.recorder.pendingNotifications'``, scoping pending notifications to the current
   workspace and persisting them across VS Code reloads and restarts without writing files to
   the workspace tree. On construction, ``PendingNotificationStore`` loads entries from
   ``PendingStorage`` and filters out malformed records (requiring string ``id``, ``actorId``,
   ``actorName``, ``transcriptPath`` and finite number ``startedAt``). Entries stay in
   chronological order (insertion / ``startedAt`` ascending). All mutating operations
   (``add``, ``remove``, ``removeMany``) are serialized through a single FIFO promise chain so
   that each mutation computes its next snapshot from the latest committed ``entries`` only
   after the preceding ``storage.save(...)`` settles, updates in-memory ``entries`` and fires
   ``onDidChange`` on success, and keeps the chain usable if a save rejects. ``extension.ts``
   keeps context key ``jarvis.recordingPending`` synchronized with ``pendingStore.count > 0``
   on activation and on every ``onDidChange``.

   ``PendingNotificationStore`` also exposes ``findByTranscriptPath(transcriptPath: string)``
   (comparing ``path.resolve`` normalized paths, case-insensitive on ``win32``) so reopened
   Recorder views (``SPEC_REC_LIVEVIEW``) derive pending eligibility strictly from persisted
   pending state.

   **Pending overview Quick Pick (``jarvis.notifyPendingRecording``):**

   * When ``pendingStore.count === 0``: ``showInformationMessage('No pending recording
     notifications.')`` and return.
   * Otherwise open a ``createQuickPick`` overview with ``title: 'Pending Recording
     Notifications (<N>)'`` and ``placeholder: 'Select a pending recording to notify its
     Actor, notify all, or open in Recorder View'``:

     * When ``count >= 2``: first item ``{ label: '$(bell) Notify all (<N>)', description:
       'Send all pending Actor notifications' }``, followed by a
       ``QuickPickItemKind.Separator`` (``'Pending recordings'``), followed by one item per
       pending entry.
     * When ``count === 1``: one item for that pending entry.
     * Each entry item displays ``label: entry.actorName``, ``description: <YYYY-MM-DD HH:mm>``
       (local time formatted from ``entry.startedAt``),
       ``detail: path.basename(entry.transcriptPath)``, and an inline item button
       ``{ iconPath: new vscode.ThemeIcon('open-preview'), tooltip: 'Open in Recorder View' }``.
   * Accepting an entry item notifies that single recording; accepting ``Notify all (<N>)``
     notifies all pending recordings; clicking an entry item's ``Open in Recorder View``
     button opens that finished recording in the Recorder view (``SPEC_REC_LIVEVIEW``) without
     notifying it; cancelling sends nothing and leaves all entries pending.

   **Pre-send validation, concurrency guard, and error handling (single entry and Notify all):**

   To prevent duplicate publication across competing actions (Live View button, Quick Pick,
   and Notify all) and across post-send persistence failures, the session tracks two in-memory
   sets of entry IDs: ``inFlight`` (currently being notified or cleaned up) and ``sent``
   (already published via ``api.sendMessage`` in this session).

   For each target entry:

   1. Synchronously check that the entry is still present in ``PendingNotificationStore`` and
      its ``id`` is not in ``inFlight``. If it is absent or already ``inFlight``, skip it
      without sending. Otherwise add ``id`` to ``inFlight`` synchronously and remove it in
      ``finally``.
   2. If ``id`` is already in ``sent`` (a previous call in this session published the message
      but failed to persist removal), do **not** call ``api.sendMessage`` again; retry
      ``pendingStore.remove(id, true)`` only, and report a cleanup warning if removal still
      fails.
   3. Otherwise verify ``fileExists(entry.transcriptPath)`` (``fs.existsSync`` in
      ``extension.ts``) and ``api.listActors().find(a => a.id === entry.actorId)`` (same ID
      lookup as ``SPEC_REC_BUTTON`` AC-5).
   4. If both exist, call ``api.sendMessage(actor.address || actor.name, 'Recorder', 'A new
      meeting transcript is available: ' + entry.transcriptPath)``. As soon as
      ``api.sendMessage`` returns without throwing, add ``id`` to ``sent`` immediately
      (before awaiting ``pendingStore.remove(id, true)``) so a failed save cannot make the
      entry eligible for a second send in this session.
   5. If the transcript file is missing, the Actor is not found in ``api.listActors()``, or
      ``api.sendMessage`` throws: do **not** add ``id`` to ``sent`` and do **not** remove the
      entry from ``PendingNotificationStore``.

   * **Single-entry failure:**

     * *Failed send (missing file, missing Actor, or ``sendMessage`` error):* show
       ``showWarningMessage`` naming ``entry.actorName``,
       ``path.basename(entry.transcriptPath)``, and the exact reason(s), with action button
       ``'Dismiss pending entry'``. Only if the user clicks that button is the entry removed.
     * *Cleanup failure after successful send (``remove`` threw after ``sendMessage``
       succeeded):* show ``showWarningMessage`` stating clearly that the notification was
       already sent and only removing it from the pending list failed (with the error reason),
       with action button ``'Retry cleanup'`` (which retries ``remove(id, true)`` without
       resending).

   * **Notify-all outcome:** process every entry independently so valid entries are still
     sent and removed. If all succeed, show ``showInformationMessage`` with the count sent.
     If any fail, show ``showWarningMessage`` reporting how many succeeded (if any),
     distinguishing failed sends from post-send cleanup failures by entry, and offering
     ``'Dismiss failed entries'`` for unsent entries (or ``'Retry cleanup'`` when only
     post-send cleanup failed). Never resend an entry already in ``sent``.
   * **Persistence / recovery limit:** ``api.sendMessage`` appends to the workspace message
     queue while ``PendingStorage.save`` writes to VS Code ``workspaceState``; there is no
     cross-store transaction. Duplicate sends are prevented for the lifetime of the active
     extension host session, but if ``workspaceState`` persistence fails and the host reloads
     before cleanup succeeds, the persisted entry may reappear after reload (at-least-once
     delivery across a reload following a failed persistence write).

   **Acceptance Criteria:**

   * AC-1: In automatic mode, one message per recording is sent after the file is closed,
     whatever ended the recording (``REQ_REC_DISPATCH`` AC-2).
   * AC-2: The message text names the new transcript and contains its full path
     (``REQ_REC_DISPATCH`` AC-2).
   * AC-3: A start that failed sends nothing and adds no pending entry.
   * AC-4: In deferred mode, ending a recording adds one independent ``PendingNotification``
     entry persisted in ``context.workspaceState`` under
     ``'jarvis.recorder.pendingNotifications'`` and sends nothing (``REQ_REC_DISPATCH``
     AC-3, AC-4).
   * AC-5: Starting or ending a subsequent recording never sends, replaces, or removes
     existing pending entries, and overlapping ``add`` / ``remove`` / ``removeMany`` calls are
     serialized on a FIFO chain so unrelated entries are never lost in memory or on reload
     (``REQ_REC_DISPATCH`` AC-3, AC-4).
   * AC-6: ``jarvis.notifyPendingRecording`` opens the Quick Pick showing Actor name, local
     start time (``YYYY-MM-DD HH:mm``), and transcript filename, plus ``Notify all (<N>)``
     when ``N >= 2``; competing or repeated notification actions in the same session never
     publish the same entry twice, and a post-send cleanup failure is reported distinctly
     without resending on retry (``REQ_REC_DISPATCH`` AC-5).
   * AC-7: When a pending entry's transcript file is missing, its target Actor no longer
     exists in ``api.listActors()``, or ``api.sendMessage`` throws, no silent removal occurs;
     the user is informed with the entry and reason and offered an explicit dismiss action
     (``REQ_REC_DISPATCH`` AC-6).
