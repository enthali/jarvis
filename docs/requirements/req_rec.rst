Recording Requirements
======================

.. req:: Recording Enabled Setting
   :id: REQ_REC_ENABLE
   :status: implemented
   :priority: mandatory
   :implements: US_REC_ENABLE

   **Description:**
   The extension SHALL provide a ``jarvis.recording.enabled`` setting in a dedicated
   "Jarvis Recorder" settings group that enables or disables the entire Recording feature.

   **Acceptance Criteria:**

   * AC-1: The setting type SHALL be ``boolean`` with default value ``false``
   * AC-2: The setting SHALL belong to a settings group titled "Jarvis Recorder"
   * AC-3: When ``false``, no start-recording action SHALL appear on Actor nodes and
     ``jarvis.startRecording`` SHALL NOT appear in the Command Palette
   * AC-4: When ``true``, the start-recording action SHALL be available on Actor nodes (``REQ_REC_BUTTON``)
   * AC-5: Setting it to ``false`` SHALL affect only the start of recordings: a running
     recording, its StatusBar item, and existing pending notifications (``REQ_REC_DISPATCH``)
     SHALL NOT be affected


.. req:: Start Recording and Recording Indicator at the Actor
   :id: REQ_REC_BUTTON
   :status: implemented
   :priority: mandatory
   :implements: US_REC_CAPTURE; US_REC_ENABLE
   :links: REQ_REC_LIVEVIEW; REQ_COM_STATE; REQ_ENG_ACTORINDICATOR; REQ_ENG_ACTORMARK

   **Description:**
   The extension SHALL let the user start a recording for an Actor from the
   ACTORS tree or by command, and SHALL mark the Actor that is being recorded.

   **Acceptance Criteria:**

   * AC-1: A ``jarvis.startRecording`` command SHALL appear as an inline action to the
     right of an Actor node's name, on hover, when ``jarvis.recording.enabled`` is ``true``
     and no recording is running. Invoked there, it SHALL record for that Actor without
     asking for a target.
   * AC-2: Invoked from the Command Palette, ``jarvis.startRecording`` SHALL ask the user
     to pick the target Actor from the Actors listed in the ACTORS view and start the
     recording for the chosen one. Cancelling the pick SHALL start nothing.
   * AC-3: While a recording runs, the Actor it is for SHALL show a red filled circle icon in
     front of its name, always visible (not only on hover). While the Actor is Idle
     (``REQ_COM_STATE``), it takes the place of any indicator, such as the mail icon
     (``REQ_ENG_ACTORINDICATOR``); an activity state other than Idle is shown instead of it, and
     the recording icon shows again when the Actor is Idle. When the recording is over,
     the icon of the next source still present applies (``REQ_ENG_ACTORINDICATOR`` AC-2),
     or none.
   * AC-4: While a recording runs, the inline action of every Actor SHALL bring the
     transcript view (``REQ_REC_LIVEVIEW``) back instead of starting a recording; it SHALL NOT
     end a recording
   * AC-5: A recording counts as running from its start until its transcript is complete
     (``REQ_REC_TRANSCRIPTFILE`` AC-3). Attempting to start another recording while one is
     running SHALL show a warning message and not start a new recording; this can only
     happen from the Command Palette, because the inline action is not shown meanwhile (AC-1).
   * AC-6: When the extension is deactivated (VS Code closed or reloaded) while a recording
     runs, the recording SHALL end at once, without waiting for further recognition results.
     The extension SHALL save the text received so far in the transcript file on a
     best-effort basis without a guarantee: the transcript may lack its last words and more,
     for example when writing fails or the host ends first. In automatic notification mode
     it SHALL attempt the notification of the Actor (``REQ_REC_DISPATCH``) on a best-effort
     basis, so the message may not be sent. In deferred notification mode it SHALL send no
     notification and SHALL attempt to record the recording as pending (``REQ_REC_DISPATCH``)
     on a best-effort basis. Closing the view as part of the shutdown SHALL NOT raise the
     question of ``REQ_REC_LIVEVIEW`` AC-5.


.. req:: Recording StatusBar Timer
   :id: REQ_REC_STATUSBAR
   :status: approved
   :priority: mandatory
   :implements: US_REC_CAPTURE; US_REC_DISPATCH
   :links: REQ_REC_LIVEVIEW; REQ_REC_DISPATCH

   **Description:**
   The extension SHALL show a StatusBar item while a recording is running,
   displaying a red filled circle, the Actor name and the elapsed time, and a
   separate StatusBar item while deferred recording notifications are pending.

   **Acceptance Criteria:**

   * AC-1: The running-recording StatusBar item SHALL be visible only while a recording is running
   * AC-2: The running-recording item SHALL show a red filled circle, the Actor name and the elapsed time;
     the time format is decided at design level and is the same as in ``REQ_REC_LIVEVIEW`` AC-2
   * AC-3: The elapsed time SHALL update every second
   * AC-4: Clicking the running-recording StatusBar item SHALL bring the active recording's
     transcript view tab (``REQ_REC_LIVEVIEW`` AC-6) forward and focus it so the end-recording
     control is reachable; it SHALL NOT end the recording
   * AC-5: While one or more pending recording notifications exist (``REQ_REC_DISPATCH``),
     a separate StatusBar item SHALL be visible with a clear Recorder-scoped label showing the
     count of pending recordings, independent of whether a recording is currently running or
     ``jarvis.recording.enabled`` is ``false``
   * AC-6: When no pending recording notifications exist, the pending StatusBar item SHALL be hidden
   * AC-7: Clicking the pending StatusBar item SHALL open the clearly labeled pending-notifications
     overview (``REQ_REC_DISPATCH`` AC-5) supporting single notification, bulk notification, and
     opening a pending recording in the Recorder view


.. req:: Transcript Dispatch
   :id: REQ_REC_DISPATCH
   :status: implemented
   :priority: mandatory
   :implements: US_REC_DISPATCH
   :links: REQ_REC_TRANSCRIPTFILE; REQ_MSG_QUEUE

   **Description:**
   When the transcript of a recording is complete, the extension SHALL notify the
   target Actor of the new transcript via the Message Queue — either immediately
   (default) or later on demand when deferred notification is enabled.

   **Acceptance Criteria:**

   * AC-1: A ``jarvis.recording.deferNotification`` setting (``boolean``, default ``false``)
     in the "Jarvis Recorder" settings group SHALL control whether notification is automatic
     (``false``) or deferred (``true``). The setting SHALL be evaluated when the recording ends.
   * AC-2: In automatic mode, once the transcript is complete (``REQ_REC_TRANSCRIPTFILE`` AC-3),
     the extension SHALL append a notification message addressed to the target Actor. The
     message SHALL state that a new transcript is available and SHALL contain the full path of
     the transcript file, not its content; the Actor reads the file on demand. At VS Code
     shutdown no further recognition is awaited and the message is only attempted
     (``REQ_REC_BUTTON`` AC-6).
   * AC-3: In deferred mode, when the transcript is complete, the extension SHALL NOT send
     the message immediately; it SHALL record the completed recording (original target Actor,
     recording start time, and transcript file path) as a pending notification. Starting or
     completing another recording SHALL NOT send, overwrite, or remove any existing pending
     notification, and overlapping additions and removals SHALL preserve every unrelated
     pending entry both in memory and in persisted state. At VS Code shutdown in deferred
     mode, no message SHALL be sent and recording the pending entry is best-effort
     (``REQ_REC_BUTTON`` AC-6).
   * AC-4: Pending notifications SHALL survive a VS Code reload or restart and SHALL be
     scoped to the current workspace.
   * AC-5: The extension SHALL provide a ``Notify Actor`` action accessible from the Command
     Palette, the pending StatusBar item (``REQ_REC_STATUSBAR`` AC-7), and the Transcript View
     of a finished pending recording (``REQ_REC_LIVEVIEW`` AC-7, AC-8). The pending overview
     SHALL be clearly labeled with the pending count, SHALL allow the user to send either one
     chosen pending recording or all pending recordings at once, and SHALL allow opening a
     pending recording in the Recorder view without notifying it; cancelling SHALL send
     nothing and leave all entries pending. Sending one pending recording SHALL send at most
     one message (in the format of AC-2) to that recording's original Actor and remove only
     that entry from the pending list; concurrent or repeated ``Notify Actor`` invocations in
     the same session SHALL NOT publish the same pending entry twice. If the message is
     published successfully but removing the entry from persisted pending state fails, the
     extension SHALL distinguish that cleanup failure from a failed send and SHALL NOT resend
     that entry when the action is repeated in the same session (cross-reload recovery after a
     failed persistence write is not guaranteed because queue publication and workspace-state
     persistence are separate non-transactional stores).
   * AC-6: Before sending a pending notification, the extension SHALL verify that the
     transcript file still exists and the target Actor still exists in the workspace. If either
     is missing or sending fails, the extension SHALL NOT send the message and SHALL NOT
     silently drop the pending entry; it SHALL inform the user naming the entry and the reason
     and offer an explicit action to dismiss the failed entry. When notifying all pending
     recordings, valid entries SHALL be sent and removed while failed entries remain pending
     and are reported together with an explicit dismiss action.


.. req:: Transcript File
   :id: REQ_REC_TRANSCRIPTFILE
   :status: implemented
   :priority: mandatory
   :implements: US_REC_TRANSCRIPT
   :links: REQ_REC_SPEECH

   **Description:**
   Each recording SHALL write its transcript to a plain-text file in the target
   Actor's folder. The exact location and the file naming are decided at design level.

   **Acceptance Criteria:**

   * AC-1: One text file per recording SHALL be created in the target Actor's folder,
     named so that the start date and time of the recording can be read from the name. An
     existing file SHALL NOT be overwritten, also not by a recording started right after
     another one.
   * AC-2: The file SHALL be created when the recording starts, and the recognised text
     SHALL be appended to it while the recording runs. A recording that does not start
     SHALL leave no file behind.
   * AC-3: After the recording ends, the remaining recognised text SHALL be written and
     the file is then complete, within the delay of ``REQ_REC_SPEECH`` AC-4
   * AC-4: While the recording runs, the extension SHALL write a time mark with the local
     time, as ``[HH:MM]`` on a line of its own, before the first recognised text and before the
     first text after each full minute since the previous mark. No marks are written during
     silence. A mark MAY fall inside a sentence.


.. req:: Local Speech Recognition
   :id: REQ_REC_SPEECH
   :status: approved
   :priority: mandatory
   :implements: US_REC_TRANSCRIPT

   **Description:**
   While a recording runs, the extension SHALL recognise the speech of the meeting on
   the user's computer and turn it into text.

   **Acceptance Criteria:**

   * AC-1: The recording SHALL capture both the microphone and the computer's audio
     output (speakers); the speech of both SHALL be recognised and appear in the same
     transcript. Separate channels or speaker labels are not required. If only one of the
     two sources can be captured, at the start or later, the extension SHALL warn the user,
     naming the missing source, and the recording SHALL continue with the other one. If
     neither can be captured, the recording SHALL NOT start (``REQ_REC_FAILURE`` AC-1); if
     both are lost later, that is a breakdown (``REQ_REC_FAILURE`` AC-2).
   * AC-2: Recognition SHALL run on the user's computer. No audio SHALL be sent to a
     cloud or any other network service.
   * AC-3: The extension SHALL NOT write audio to disk at any point; only the transcript is
     persisted
   * AC-4: Recognised text SHALL be written to the transcript file at most 20 seconds
     after it was spoken. After the recording ends, the remaining speech SHALL be
     recognised and written within the same limit.
   * AC-5: German and English SHALL be recognised in the same meeting without the user
     selecting a language. Occasionally misrecognised words, or a sentence recognised
     entirely in the other language, are acceptable.
   * AC-6: The recognised text SHALL NOT be written to the log; only the number of words
     recognised so far, at intervals (the interval is decided at design level)
   * AC-7: The recorder SHALL support Windows. On any other platform a recording SHALL NOT
     start (``REQ_REC_FAILURE`` AC-1) and the notice SHALL name the platform as the reason.
   * AC-8: Components that the recognition needs and that are not yet on the machine SHALL be
     fetched once, at the first start, with visible progress; the recording begins when they
     are ready. If they cannot be fetched, the recording SHALL NOT start
     (``REQ_REC_FAILURE`` AC-1).


.. req:: Transcription Failure Notice
   :id: REQ_REC_FAILURE
   :status: approved
   :priority: mandatory
   :implements: US_REC_TRANSCRIPT
   :links: REQ_REC_LIVEVIEW; REQ_REC_DISPATCH

   **Description:**
   The extension SHALL tell the user immediately when speech recognition, audio capture or
   the writing of the transcript cannot run, so that a silent failure is not mistaken for a
   quiet meeting.

   **Acceptance Criteria:**

   * AC-1: If recognition, audio capture or the transcript file cannot start (for example on an
     unsupported platform, or without the speech model), the extension SHALL show an error
     notification naming the reason and SHALL NOT start the recording (no indicator, no view)
   * AC-2: If recognition breaks down, all audio sources are lost, or the transcript file
     cannot be written (folder gone, disk full) while a recording runs, the extension SHALL
     show an error notification at once, not only when the recording ends
   * AC-3: The text recognised up to a breakdown SHALL remain in the transcript file
   * AC-4: A breakdown SHALL end the recording as the end-recording button does
     (``REQ_REC_LIVEVIEW`` AC-4); notification follows ``REQ_REC_DISPATCH`` (sent
     immediately, or recorded as pending when deferred notification is enabled). If the
     meeting goes on, the user starts a new recording, which yields a second transcript and
     a second notification. A breakdown right after the start may leave an empty transcript
     file; that is accepted and notification still applies.


.. req:: Transcript View
   :id: REQ_REC_LIVEVIEW
   :status: approved
   :priority: mandatory
   :implements: US_REC_LIVEVIEW; US_REC_CAPTURE
   :links: REQ_MSG_EDITORPLACEMENT; REQ_REC_TRANSCRIPTFILE; REQ_REC_DISPATCH

   **Description:**
   While a recording runs, the extension SHALL show the live transcript in a view that
   also holds the control to end the recording.

   **Acceptance Criteria:**

   * AC-1: When a recording starts, a new view tab SHALL open automatically in the Secondary
     editor column in the sense of ``REQ_MSG_EDITORPLACEMENT`` AC-3 (the last existing
     column, not a fixed one), SHALL leave the user's focus where it was, and SHALL NOT
     replace or close any open view tab of an earlier finished recording
   * AC-2: At the top, the view SHALL show a prominent end-recording button and, next to
     it, the name of the Actor, the elapsed time and the number of words recognised so far
   * AC-3: Below, the view SHALL show the recognised text as it arrives and SHALL keep
     the newest text visible without the user scrolling
   * AC-4: Pressing the end-recording button SHALL end the recording: the remaining
     speech is recognised, the transcript file is completed (``REQ_REC_TRANSCRIPTFILE``
     AC-3), and notification follows ``REQ_REC_DISPATCH``
   * AC-5: If the user closes the active recording's view while a recording runs, the
     extension SHALL ask whether to end the recording. "Yes" SHALL end it as in AC-4; "No"
     SHALL reopen the active view as in AC-1.
   * AC-6: When the running recording's view is brought back during a recording
     (``REQ_REC_BUTTON`` AC-4, ``REQ_REC_STATUSBAR`` AC-4), the active recording's tab (never
     an earlier finished tab) SHALL be revealed and focused where it is, also when hidden
     behind another tab, with the end-recording control immediately reachable and the whole
     text recognised so far shown
   * AC-7: After a recording has ended, its tab SHALL stay open with the final text until
     the user closes it; closing a finished tab SHALL NOT raise the question of AC-5. In
     automatic notification mode the top-bar button SHALL be disabled and have no effect; in
     deferred notification mode it SHALL become a ``Notify Actor`` action for that finished
     recording and become disabled once that recording's notification has been sent or
     dismissed from any entry point.
   * AC-8: The extension SHALL allow reopening any finished recording in its own Recorder view
     tab on demand from its transcript, including from the VS Code Explorer context menu, the
     Jarvis Actor file tree context menu, and the pending overview without notifying. Whether
     ``Notify Actor`` is offered in a reopened tab SHALL be derived exclusively from the
     persisted pending notification state (``REQ_REC_DISPATCH`` AC-4), never from the
     transcript file content; if the recording is not pending, the button SHALL be disabled.
