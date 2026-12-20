Automation Requirements
=======================

.. req:: Heartbeat Definition via AHP Automations
   :id: REQ_AUT_JOBCONFIG
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS; REQ_CFG_HEARTBEATINTERVAL

   **Description:**
   Heartbeats SHALL be stored exclusively in the Agent Host automations catalog
   (``ahp-automations://``) through ``AhpAutomationsPort``
   (``REQ_COM_AUTOMATIONS``). Jarvis SHALL NOT read, write, or create
   ``.jarvis/heartbeat.yaml``.

   **Acceptance Criteria:**

   * AC-1: Each Heartbeat SHALL carry ``_meta['jarvis.kind'] === 'heartbeat'``,
     ``_meta['jarvis.actor']`` (target Actor address/name),
     ``_meta['jarvis.id']`` (stable Heartbeat identifier),
     ``_meta['jarvis.heartbeatName']`` (unique name),
     ``_meta['jarvis.schedule']`` (5-field cron expression or omitted for
     interval mode), ``_meta['jarvis.intervalSec']`` (integer seconds >= 10,
     defaulting to ``jarvis.heartbeatInterval``), and
     ``_meta['jarvis.runCount']`` (integer).
   * AC-2: Message text SHALL be prefixed with ``[Jarvis Heartbeat]`` followed
     by a single space.
   * AC-3: ``"manual"`` schedule mode and legacy YAML script/agent/queue steps
     are retired.
   * AC-4: On activation, if a legacy ``.jarvis/heartbeat.yaml`` file exists on
     disk, Jarvis SHALL log one clear warning informing the user that
     Heartbeats now live in AHP automations and that legacy entries are not
     migrated automatically, leaving the file untouched on disk.


.. req:: Heartbeat Self-Rearm Scheduler
   :id: REQ_AUT_SCHEDULER
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS; REQ_CFG_HEARTBEATINTERVAL

   **Description:**
   Because the Agent Host requires a ``oneTime`` trigger when targeting an
   existing chat, Heartbeats SHALL recur by self-rearming through
   ``AhpAutomationsPort`` whenever a Heartbeat run completes. Jarvis SHALL NOT
   run a local ``setInterval`` cron poll loop.

   **Acceptance Criteria:**

   * AC-1: When ``AhpAutomationsPort.onCompleted`` fires for an enabled
     workspace-owned recurring ``heartbeat`` entry (live or on reconnect
     snapshot recovery), Jarvis SHALL derive the deterministic successor
     ``resource`` / ``creationId`` from ``(id, nextRunCount)`` and check the
     workspace catalog for any existing later generation of the same Heartbeat
     (matching ``successorResource`` or same ``id`` with
     ``jarvis.runCount > entry.runCount``). If any later generation already
     exists (whether the immediate successor or an already-advanced
     generation), Jarvis SHALL skip creating a duplicate or replaying a
     consumed one-time identity and proceed directly to removing the stale
     predecessor. Otherwise Jarvis SHALL **first** schedule the next
     ``oneTime`` automation on the same ``{ session, chat }`` conversation
     with ``jarvis.runCount`` incremented by 1 and **only after successor
     creation is confirmed by the Host**, remove the completed predecessor
     entry. If successor creation fails or the connection drops before removal,
     the completed predecessor remains in the Host catalog so the next
     reconnect snapshot retries and completes the transition without losing the
     schedule or duplicating the successor.
   * AC-2: Next ``runAt`` SHALL be computed from ``jarvis.schedule`` (5-field
     cron via ``cron-parser``) when set, or ``now + intervalSec`` seconds
     (defaulting to ``jarvis.heartbeatInterval``) otherwise.
   * AC-3: Completion handling SHALL be deduplicated per ``resource`` across
     both snapshot recovery and live updates so a completed Heartbeat tick
     re-arms at most once.
   * AC-4: Paused Heartbeats (``enabled === false``) SHALL NOT re-arm. Manual
     one-shot runs (``jarvis.runNow === true``) SHALL be removed on completion
     without re-arming.


.. req:: Legacy Script Step Execution (Retired)
   :id: REQ_AUT_JOBEXEC
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS

   **Description:**
   Legacy local execution of ``python``, ``powershell``, ``command``,
   ``agent``, and ``queue`` steps in ``heartbeat.ts`` is retired. Heartbeats
   deliver prompts directly into the target Actor's chat via AHP automations.

   **Acceptance Criteria:**

   * AC-1: ``packages/core/src/apps/session/heartbeat.ts`` and all local script,
     agent, and queue step executors are removed.


.. req:: Legacy Manual Job Trigger (Retired)
   :id: REQ_AUT_MANUALRUN
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_AUT_RUNJOB

   **Description:**
   Legacy ``"manual"`` schedule mode is retired. On-demand execution of any
   AHP-backed Heartbeat is provided by ``REQ_AUT_RUNJOB``.

   **Acceptance Criteria:**

   * AC-1: No ``"manual"`` schedule jobs are supported; immediate execution
     uses ``REQ_AUT_RUNJOB``.


.. req:: Status Bar Next-Heartbeat Display
   :id: REQ_AUT_STATUSBAR
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS

   **Description:**
   A VS Code status bar item SHALL display the soonest active Heartbeat from
   ``AhpAutomationsPort`` and its next scheduled fire time.

   **Acceptance Criteria:**

   * AC-1: When at least one enabled Heartbeat exists in
     ``AhpAutomationsPort``, the status bar item SHALL show its name and next
     fire time and update live on ``AhpAutomationsPort.onChanged``.
   * AC-2: When no enabled Heartbeat exists or AHP automations are unavailable,
     the status bar item SHALL hide cleanly without error.


.. req:: Legacy Output Channel Failure Notification (Retired)
   :id: REQ_AUT_OUTPUT
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS

   **Description:**
   Heartbeat scheduling, re-arm, and error messages SHALL be written to the
   shared Jarvis ``LogOutputChannel``; the legacy script runner output channel
   is retired.

   **Acceptance Criteria:**

   * AC-1: Scheduling, re-arm, pause, resume, cancel, and error events are
     logged with a ``[Heartbeat]`` prefix to the shared Jarvis log channel.


.. req:: Heartbeat Tree View
   :id: REQ_AUT_HEARTBEATVIEW
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT; US_AUT_HEARTBEATTREE
   :links: REQ_COM_AUTOMATIONS; REQ_EXP_TREEVIEW; REQ_EXP_TREEREFRESH

   **Description:**
   A top-level ``jarvisHeartbeat`` ("Heartbeat") sidebar view SHALL display all
   Heartbeats from ``AhpAutomationsPort`` (both active and paused).

   **Acceptance Criteria:**

   * AC-1: The view SHALL be visible when ``jarvis.heartbeat.enabled`` is
     ``true`` and ``jarvis.heartbeat.showInView`` is ``true`` (boolean, default
     ``true``; ``SPEC_CFG_VIEWGATING``). Setting ``jarvis.heartbeat.showInView``
     to ``false`` SHALL hide only the Heartbeat view immediately without reload
     and SHALL NOT disable the Heartbeat feature or stop, cancel, or suppress
     Heartbeat scheduling, re-arming, delivery, status bar, commands, or tools.
   * AC-2: Each Heartbeat SHALL appear with its name, target Actor, schedule or
     interval, and next run time (or ``⏸ paused`` when disabled), using icon
     ``$(pulse)`` when active and ``$(debug-pause)`` when paused.
   * AC-3: Active nodes SHALL carry ``contextValue = heartbeatJob`` (inline
     pause, run-now, cancel); paused nodes SHALL carry
     ``contextValue = heartbeatJobPaused`` (inline resume, run-now, cancel).
   * AC-4: The view SHALL refresh live on ``AhpAutomationsPort.onChanged`` and
     return ``[]`` with no error when AHP automations are unavailable.
   * AC-5: The label of an active Heartbeat node SHALL start with its next run in
     local time, ``HH:MM · <name>`` when the run is today and
     ``<short weekday> <day> <short month> HH:MM · <name>`` (locale formatted)
     when it is on another day (``SPEC_UI_NEXTTRIGGER``). When no valid next run
     exists, or the Heartbeat is paused, the label SHALL be the name alone.
   * AC-6: The tooltip of every Heartbeat node SHALL show the name, the target
     Actor, the schedule (cron expression or interval), and the full next run
     (date, time with seconds and UTC offset) or ``paused``.


.. req:: Run Single Heartbeat Now
   :id: REQ_AUT_RUNJOB
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS

   **Description:**
   The user SHALL be able to trigger an immediate one-shot run of any active or
   paused Heartbeat from the Heartbeat view or an Actor's ``Automations`` node.

   **Acceptance Criteria:**

   * AC-1: Clicking the inline ``$(play)`` button SHALL trigger an immediate
     one-shot run (``_meta['jarvis.runNow'] = true``) of the Heartbeat prompt
     (with ``[Jarvis Heartbeat]`` preamble) in the target Actor's chat via
     ``AhpAutomationsPort`` and show an informational confirmation toast naming
     the Heartbeat, leaving the recurring Heartbeat entry untouched.
   * AC-2: Transient ``jarvis.runNow === true`` entries SHALL be excluded from
     ``jarvis_listJobs``, the Heartbeat tree view, the Actor ``Automations``
     node, and the status bar, and SHALL be removed via
     ``AhpAutomationsPort.remove`` upon completion (both live and on reconnect
     snapshot recovery) without re-arming.


.. req:: Heartbeat Registration Tools
   :id: REQ_AUT_JOBREG
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS; REQ_ENG_TOOLREGISTRY

   **Description:**
   Agents and MCP clients SHALL register and remove Actor Heartbeats through
   ``jarvis_registerJob`` and ``jarvis_removeJob`` backed by
   ``AhpAutomationsPort`` (``REQ_COM_AUTOMATIONS``).

   **Acceptance Criteria:**

   * AC-1: ``jarvis_registerJob`` SHALL accept ``name`` (string), ``actor``
     (string — target Actor address/name), ``text`` (string — prompt body), and
     either ``schedule`` (5-field cron string) or optional ``intervalSec``
     (integer >= 10, defaulting to ``jarvis.heartbeatInterval``). It SHALL
     validate the target Actor and schedule, replace any existing Heartbeat
     with the same ``name``, schedule a ``oneTime`` AHP automation via
     ``AhpAutomationsPort.schedule``, and return
     ``{ id, name, actor, nextRunAt }``.
   * AC-2: ``jarvis_removeJob`` SHALL accept ``name`` (string — Heartbeat name
     or id), stop the logical Heartbeat completely — including coordinating
     with any in-flight self-rearm and removing any successor generation that
     arrives while removal is in progress — via ``AhpAutomationsPort.remove``
     without touching unrelated Heartbeats or other workspaces, and return
     ``{ status: 'removed' }`` only once every matching generation's removal is
     confirmed by the Host (returning ``{ status: 'not_found' }`` if none
     existed, or an explicit error if the Host rejects or fails to confirm
     removal).
   * AC-3: When AHP automations are unavailable, both tools SHALL return an
     explicit error and never fall back to local files.


.. req:: Pause and Resume Heartbeats
   :id: REQ_AUT_PAUSE
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS; REQ_AUT_HEARTBEATVIEW

   **Description:**
   Users SHALL be able to pause and resume any Heartbeat in place via
   ``AhpAutomationsPort.update`` (``automation/updateRequested``) without
   removing the existing automation, because the installed Agent Host rejects
   creating a disabled scheduled chat and deleting before recreating risks
   losing the schedule on rejection.

   **Acceptance Criteria:**

   * AC-1: Pausing an active Heartbeat SHALL dispatch an in-place update
     setting ``enabled: false`` and ``_meta['jarvis.paused'] = true``
     (preserving ``_meta['vscode.scheduledChat']`` and all Heartbeat metadata)
     so it stays visible as paused and does not fire; if the Host rejects the
     update, the active Heartbeat SHALL remain intact.
   * AC-2: Resuming a paused Heartbeat SHALL dispatch an in-place update
     setting ``enabled: true``, a fresh ``oneTime`` trigger with the next
     computed ``runAt``, and ``_meta['jarvis.paused'] = false``; if the Host
     rejects the update, the paused Heartbeat SHALL remain intact.


.. req:: List Heartbeats LM+MCP Tool
   :id: REQ_AUT_LISTJOBS_TOOL
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_COM_AUTOMATIONS; REQ_ENG_TOOLREGISTRY

   **Description:**
   ``jarvis_listJobs`` SHALL return all Heartbeats from
   ``AhpAutomationsPort.list({ kind: 'heartbeat' })`` via the shared engine
   tool registry (LM and MCP).

   **Acceptance Criteria:**

   * AC-1: ``jarvis_listJobs`` takes no input and returns
     ``{ jobs: [{ id, name, actor, schedule, intervalSec, enabled, nextRunAt, runCount }] }``
     for workspace-owned recurring Heartbeats only (excluding transient
     ``jarvis.runNow === true`` one-shot entries).
   * AC-2: When AHP automations are unavailable, ``jarvis_listJobs`` SHALL
     return ``{ jobs: [] }`` without error.


.. req:: Legacy Load-Time Queue Validation (Retired)
   :id: REQ_AUT_HEARTBEAT_LOAD_VALIDATION
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT_VALIDATION
   :links: REQ_AUT_JOBREG

   **Description:**
   Legacy YAML load-time queue-step validation is retired with
   ``heartbeat.yaml``. Target Actor resolution happens on
   ``jarvis_registerJob`` via ``AhpClient.resolveActorTarget``.

   **Acceptance Criteria:**

   * AC-1: ``jarvis_registerJob`` rejects unknown or ambiguous target Actors
     before scheduling an AHP automation.


.. req:: Legacy Fire-Time Queue Skip (Retired)
   :id: REQ_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT_VALIDATION
   :links: REQ_AUT_JOBEXEC

   **Description:**
   Retired with legacy ``queue`` steps in ``heartbeat.ts``.

   **Acceptance Criteria:**

   * AC-1: No legacy ``queue`` step executor exists.


.. req:: ``jarvis_registerJob`` Actor Target Validation
   :id: REQ_AUT_REGISTERJOB_VALIDATION
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT_VALIDATION
   :links: REQ_AUT_JOBREG

   **Description:**
   ``jarvis_registerJob`` SHALL validate the target Actor address using the
   shared Actor resolver before scheduling the AHP automation.

   **Acceptance Criteria:**

   * AC-1: An unknown or ambiguous Actor target is rejected with an explicit
     error and no AHP automation is created.


.. req:: Legacy Queue-Step No-Regression (Retired)
   :id: REQ_AUT_HEARTBEAT_VALIDATION_NOREGRESSION
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT_VALIDATION
   :links: REQ_AUT_JOBEXEC

   **Description:**
   Retired with legacy ``queue`` steps in ``heartbeat.ts``.

   **Acceptance Criteria:**

   * AC-1: Valid Actor targets succeed consistently across ``jarvis_registerJob``,
     re-arm, pause, resume, and run-now.


.. req:: Shared Actor Resolver Reuse
   :id: REQ_AUT_HEARTBEAT_RESOLVER_REUSE
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT_VALIDATION
   :links: REQ_AUT_REGISTERJOB_VALIDATION

   **Description:**
   Heartbeat target resolution SHALL reuse the shared Actor address resolver
   and ``AhpClient.resolveActorTarget`` rather than maintaining a parallel rule.

   **Acceptance Criteria:**

   * AC-1: Heartbeats and Reminders use the exact same target resolution helper.


.. req:: Legacy Step Output Variable Interpolation (Retired)
   :id: REQ_AUT_STEP_OUTPUT_VARS
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEAT
   :links: REQ_AUT_JOBEXEC

   **Description:**
   Retired with legacy multi-step script execution in ``heartbeat.ts``.

   **Acceptance Criteria:**

   * AC-1: No local step-variable interpolation engine exists.


.. req:: Legacy Agent Step Language Model Choice (Retired)
   :id: REQ_AUT_AGENTMODEL
   :status: implemented
   :priority: optional
   :implements: US_AUT_AGENTMODEL
   :links: REQ_AUT_JOBEXEC

   **Description:**
   Retired with legacy ``agent`` steps in ``heartbeat.ts``; AHP Heartbeats run
   inside the target Actor's chat using that chat's configured model.

   **Acceptance Criteria:**

   * AC-1: No local ``vscode.lm`` agent-step executor exists in Heartbeats.


.. req:: List Available Language Models
   :id: REQ_AUT_LISTMODELS
   :status: implemented
   :priority: optional
   :implements: US_AUT_AGENTMODEL
   :links: REQ_AUT_AGENTMODEL

   **Description:**
   The extension SHALL let the user and Actors look up the available language
   model vendors and models (used by Actor creation and ``jarvis_listModels``).

   **Acceptance Criteria:**

   * AC-1: A VS Code command ``jarvis.listModels`` SHALL show the user the
     available vendors and models.
   * AC-2: A ``jarvis_listModels`` tool (LM and MCP) SHALL return the same list
     with ``{ vendor, model }`` per entry and take no input.
   * AC-3: Each entry SHALL carry only ``vendor`` and ``model`` and reflect
     what VS Code offers at the moment of the call.
