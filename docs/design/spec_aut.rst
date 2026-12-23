Automation Design Specifications
=================================

.. spec:: Heartbeat Metadata Schema and Schedule Helper
   :id: SPEC_AUT_JOBSCHEMA
   :status: implemented
   :details: REQ_AUT_JOBCONFIG; REQ_AUT_STEP_OUTPUT_VARS; REQ_AUT_AGENTMODEL
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   ``packages/core/src/apps/session/heartbeatRuntime.ts`` defines the AHP-backed
   Heartbeat metadata helpers and next-run calculation (replacing
   ``packages/core/src/apps/session/heartbeat.ts``, which is deleted).

   **Metadata keys on ``JarvisAutomationEntry.meta``:**

   * ``'jarvis.kind'``: ``'heartbeat'``
   * ``'jarvis.actor'``: canonical Actor address/name
   * ``'jarvis.id'``: stable Heartbeat UUID
   * ``'jarvis.heartbeatName'``: unique Heartbeat name
   * ``'jarvis.schedule'``: optional 5-field cron expression
   * ``'jarvis.intervalSec'``: integer seconds (>= 10, default from ``jarvis.heartbeatInterval``)
   * ``'jarvis.runCount'``: integer count of completed ticks
   * ``'jarvis.paused'``: ``true`` when paused (``enabled: false``)

   **Next-run calculation:** ``computeNextHeartbeatRunAt(opts, now)`` uses
   ``cron-parser`` v5 (``CronExpressionParser.parse(schedule, { currentDate: now }).next().toISOString()``)
   when ``schedule`` is present, or ``new Date(now.getTime() + intervalSec * 1000).toISOString()``
   when using interval mode.

   **Legacy file notice:** On activation, if ``.jarvis/heartbeat.yaml`` exists
   on disk, ``extension.ts`` logs one warning stating that Heartbeats now use
   AHP automations and legacy YAML entries are not migrated automatically; the
   file is never modified or deleted.


.. spec:: Heartbeat Self-Rearm Controller
   :id: SPEC_AUT_SCHEDULERLOOP
   :status: implemented
   :details: REQ_AUT_SCHEDULER; REQ_AUT_JOBCONFIG; REQ_CFG_HEARTBEATINTERVAL
   :links: SPEC_COM_AUTOMATIONS; SPEC_CFG_MANIFEST

   **Description:**
   ``HeartbeatController`` in ``packages/core/src/apps/session/heartbeatRuntime.ts``
   subscribes to ``AhpAutomationsPort.onCompleted`` (zero ``setInterval`` timer
   loop). When a workspace-owned ``heartbeat`` entry completes (live or on
   reconnect snapshot recovery):

   * **Manual one-shot (``entry.meta['jarvis.runNow'] === true``, F6) or
     cancellation tombstone (``entry.meta['jarvis.tombstone'] === true``, F3):**
     Calls ``automations.remove(entry.resource)`` and does NOT re-arm, leaving
     any recurring Heartbeat untouched and preventing transient entries from
     lingering in the catalog.
   * **Enabled recurring Heartbeat (crash-safe order, F3):**

     1. Computes ``nextRunCount = runCount + 1`` and
        ``nextRunAt = computeNextHeartbeatRunAt(...)`` using the entry's
        ``jarvis.schedule`` or ``jarvis.intervalSec`` (falling back to
        ``getDefaultIntervalSec()`` reading ``jarvis.heartbeatInterval``).
     2. Derives a deterministic successor ``creationId`` / ``resource`` from
        ``(entry.id, nextRunCount)`` (e.g.
        ``ahp-automation:/scheduled-chat-hb-${entry.id}-r${nextRunCount}``) so
        both concurrent windows on the same workspace and reconnect retries
        converge idempotently on one single successor automation (F4).
     3. Checks whether any later generation of the same workspace-owned
        Heartbeat already exists in ``automations.list({ kind: 'heartbeat' })``
        — either ``e.resource === successorResource`` or another entry with
        ``e.id === entry.id`` and ``jarvis.runCount > entryRunCount``. If no
        later generation exists, calls
        ``automations.schedule({ kind: 'heartbeat', title: entry.title, text: entry.text, target, runAt: nextRunAt, enabled: true, id: entry.id, resource: successorResource, creationId: successorCreationId, meta: { ...entry.meta, 'jarvis.runCount': nextRunCount, 'jarvis.paused': false } })``
        targeting the exact same ``{ session, chat }`` conversation and awaits
        Host confirmation **before** deleting the predecessor. If a later
        generation is already present (whether the immediate successor or an
        already-advanced generation after a disconnect or restart), skips
        ``schedule()`` so neither a newer clock ``runAt`` nor a consumed
        one-time identity conflicts with the Host.
     4. Only after a later generation is confirmed present, calls
        ``automations.remove(entry.resource)`` to remove the finished
        predecessor entry.
     5. Wraps the entire handler (including availability lookup) in ``try/catch``
        and logs any error with ``[Heartbeat]`` prefix without unhandled
        rejections or affecting other automations.

   * **Cancellation vs. local & cross-client re-arm coordination (F3):**
     ``HeartbeatController`` tracks active in-flight re-arms per logical
     Heartbeat ``id`` (and a cancellation guard set ``cancellingIds``).
     ``onCompleted`` checks ``cancellingIds.has(entry.id)`` **before**
     dispatching ``automations.schedule(...)`` (aborting without creating a
     successor when cancellation is already active) as well as after
     ``schedule()`` resolves (removing any successor whose create was already
     dispatched before cancellation began). Because ``cancellingIds`` is local
     to one client while the Agent Host catalog and completion broadcasts are
     shared across all same-workspace clients, cancellation also linearizes
     against concurrent clients on the Host using the Host's consumed
     one-time identity invariant (``_oneTimeCreationResources``):

     1. Marks every matching logical ``id`` in ``cancellingIds`` and enters a
        convergence loop.
     2. Awaits any local in-flight re-arms for the matching logical ``id``s,
        verifies ``automations.isAvailable()`` (throwing immediately if
        unavailable so a disconnect's fail-open empty ``list()`` is never
        mistaken for confirmed removal), and removes **all** matching
        workspace-owned ``heartbeat`` entries — **including** any existing
        ``jarvis.tombstone === true`` rows left by an interrupted prior
        cancellation — while tracking each logical ``id``'s highest observed
        non-tombstone ``runCount`` (``maxRunCount``) and conversation
        ``target`` (an existing tombstone's resource is already permanently
        burned in ``_oneTimeCreationResources``, so removing orphaned
        tombstones alone does not create another tombstone).
     3. For each cancelled logical ``id`` that had a non-tombstone generation
        removed, burns the deterministic next successor identity
        ``successorResource(id, maxRunCount + 1)`` /
        ``successorCreationId(id, maxRunCount + 1)`` on the Host:

        * Dispatches ``automations.schedule(...)`` for that exact
          ``successorResource`` / ``successorCreationId`` as a far-future
          ``oneTime`` tombstone (e.g., ``runAt`` 10 years in the future,
          ``enabled: true``, same ``{ session, chat }`` target,
          ``_meta['jarvis.tombstone'] = true``,
          ``_meta['jarvis.runCount'] = maxRunCount + 1``).
        * If the tombstone create succeeds, the Host has permanently recorded
          ``successorResource`` in ``_oneTimeCreationResources``; cancellation
          immediately calls ``automations.remove(successorResource)`` so no
          tombstone lingers in the catalog. Any concurrent or delayed
          ``createRequested(successorResource)`` from another same-workspace
          client is guaranteed to be rejected by the Host.
        * If the tombstone create is rejected because the one-time identity
          has already been used, ``successorResource`` is already permanently
          burned on the Host; cancellation records it as burned and continues
          the convergence loop to catch any already-advanced generation.
        * If the tombstone create is rejected because ``successorResource``
          already exists, another same-workspace client won the race and
          created generation ``maxRunCount + 1``; cancellation removes
          ``successorResource``, advances ``maxRunCount`` to
          ``maxRunCount + 1``, and continues the convergence loop to burn
          ``maxRunCount + 2``.
        * Any other error (disconnect, timeout, storage error) propagates
          immediately without concluding success.

     4. Repeats until zero local in-flight re-arms remain, zero matching
        workspace-owned entries (**including** any ``jarvis.tombstone === true``
        rows) remain in ``automations.list({ kind: 'heartbeat' })``, every
        cancelled logical ``id`` with a removed non-tombstone generation has
        its ``successorResource(id, maxRunCount + 1)`` burned and removed, and
        ``automations.isAvailable()`` is ``true``.

   **Filtering transient entries (F3, F6):** ``isScheduledHeartbeat(entry)``
   returns
   ``entry.kind === 'heartbeat' && entry.meta['jarvis.runNow'] !== true && entry.meta['jarvis.tombstone'] !== true``.
   ``jarvis_listJobs``, ``HeartbeatTreeProvider``, ``ActorTreeProvider``, and
   the status bar item all filter through ``isScheduledHeartbeat`` so neither a
   manual one-shot trigger nor a cancellation tombstone ever appears as a
   scheduled Heartbeat.


.. spec:: Legacy Job Step Executor (Retired)
   :id: SPEC_AUT_EXECUTOR
   :status: implemented
   :details: REQ_AUT_JOBEXEC
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   Retired. ``packages/core/src/apps/session/heartbeat.ts`` and all local step
   executors are removed.


.. spec:: Legacy Manual Job Command (Retired)
   :id: SPEC_AUT_MANUALCOMMAND
   :status: implemented
   :details: REQ_AUT_MANUALRUN
   :links: SPEC_AUT_RUNJOBCOMMAND

   **Description:**
   Retired. Immediate execution of any Heartbeat uses ``SPEC_AUT_RUNJOBCOMMAND``.


.. spec:: Status Bar Next-Heartbeat Display
   :id: SPEC_AUT_STATUSBARITEM
   :status: implemented
   :details: REQ_AUT_STATUSBAR
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   A single ``vscode.StatusBarItem`` in ``extension.ts`` subscribes to
   ``ahpClient.automations.onChanged`` and displays the soonest enabled
   ``heartbeat`` entry's name and local fire time, hiding cleanly when none
   exists or AHP automations are unavailable.


.. spec:: Heartbeat Logging (Shared Channel)
   :id: SPEC_AUT_OUTPUTCHANNEL
   :status: implemented
   :details: REQ_AUT_OUTPUT
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   All Heartbeat logs go to the shared Jarvis ``LogOutputChannel`` with the
   ``[Heartbeat]`` prefix; no separate script runner output channel is created.


.. spec:: Legacy Agent Step Executor (Retired)
   :id: SPEC_AUT_AGENTEXEC
   :status: implemented
   :details: REQ_AUT_AGENTMODEL
   :links: SPEC_AUT_EXECUTOR

   **Description:**
   Retired with ``heartbeat.ts``. The ``listAvailableModels`` helper is moved
   to ``packages/core/src/engine/core/modelCatalog.ts`` (``SPEC_AUT_LISTMODELS``).


.. spec:: Legacy Queue Step Executor (Retired)
   :id: SPEC_AUT_QUEUEEXEC
   :status: implemented
   :details: REQ_AUT_JOBEXEC
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   Retired with ``heartbeat.ts``.


.. spec:: Heartbeat Tree Provider
   :id: SPEC_AUT_HEARTBEATPROVIDER
   :status: implemented
   :details: REQ_AUT_HEARTBEATVIEW
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   ``HeartbeatTreeProvider`` in
   ``packages/core/src/apps/session/heartbeatTreeProvider.ts`` backs the
   ``jarvisHeartbeat`` sidebar view and reads live from
   ``AhpAutomationsPort.list({ kind: 'heartbeat' })`` filtered through
   ``isScheduledHeartbeat`` (excluding transient ``jarvis.runNow === true``
   entries) and subscribing to ``onChanged``. Each ``HeartbeatJobNode`` shows
   ``entry.title`` as label prefixed with the next run time
   (``SPEC_UI_NEXTTRIGGER``), target Actor + schedule (or
   ``⏸ paused``) as description, a tooltip with the full schedule and next run, icon ``$(pulse)`` or ``$(debug-pause)``,
   ``contextValue`` ``heartbeatJob`` or ``heartbeatJobPaused``, and click
   command ``jarvis.openMessageActorChat`` (``SPEC_EXP_HEARTBEAT_OPENFILE``).
   The view's ``when`` clause in ``packages/core/package.json`` is
   ``config.jarvis.heartbeat.enabled == true && config.jarvis.heartbeat.showInView == true``
   (``SPEC_CFG_VIEWGATING``); ``jarvis.heartbeat.showInView`` (default ``true``)
   is display-only and is never checked by ``extension.ts`` when activating the
   Heartbeat controller, status bar, commands, or tools.


.. spec:: Run Heartbeat Now Command
   :id: SPEC_AUT_RUNJOBCOMMAND
   :status: implemented
   :details: REQ_AUT_RUNJOB
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   ``jarvis.runHeartbeatJob`` (inline ``$(play)`` on ``heartbeatJob`` and
   ``heartbeatJobPaused`` nodes in both the Heartbeat view and the Actor
   ``Automations`` node) triggers an immediate one-shot run
   (``_meta['jarvis.runNow'] = true``) of that Heartbeat via
   ``HeartbeatController.runNow(entry)`` and shows an info toast naming the
   Heartbeat. The transient run-now entry is hidden from all lists/views/status
   bar and is automatically removed via ``automations.remove`` when its run
   completes (live or on reconnect snapshot recovery) without re-arming.


.. spec:: Pause, Resume, and Cancel Heartbeat Commands
   :id: SPEC_AUT_PAUSECOMMAND
   :status: implemented
   :details: REQ_AUT_PAUSE
   :links: SPEC_COM_AUTOMATIONS; SPEC_AUT_HEARTBEATPROVIDER

   **Description:**

   * ``jarvis.pauseHeartbeatJob``: calls
     ``automations.update(entry.resource, { enabled: false, _meta: { ...entry.meta, 'jarvis.paused': true } })``
     in place (never removing first, so a Host rejection leaves the active
     Heartbeat intact).
   * ``jarvis.resumeHeartbeatJob``: computes
     ``runAt = computeNextHeartbeatRunAt(...)`` and calls
     ``automations.update(entry.resource, { enabled: true, triggers: [{ id: 'once', kind: 'oneTime', runAt }], _meta: { ...entry.meta, 'jarvis.paused': false } })``
     in place (never removing first, so a Host rejection leaves the paused
     Heartbeat intact).
   * ``jarvis.cancelHeartbeatJob``: invokes the coordinated cancellation path
     in ``HeartbeatController`` (``SPEC_AUT_SCHEDULERLOOP``) so in-flight local
     and cross-client re-arms are stopped and confirmed removed.

   All three commands work identically from both ``HeartbeatTreeProvider`` and
   ``ActorTreeProvider`` (``SPEC_ACTOR_AUTOMATIONS``).


.. spec:: Heartbeat Registration Tools
   :id: SPEC_AUT_JOBREG
   :status: implemented
   :details: REQ_AUT_JOBREG; REQ_ENG_TOOLREF
   :links: SPEC_COM_AUTOMATIONS; SPEC_ENG_REGISTER_TOOL

   **Description:**
   ``jarvis_registerJob`` and ``jarvis_removeJob`` are registered once through
   ``engine.registerTool()`` in ``extension.ts`` (LM and MCP). Handler
   factories in ``packages/core/src/apps/session/heartbeatRuntime.ts`` depend on
   ``AhpAutomationsPort`` and ``resolveTarget(actor)``:

   * ``jarvis_registerJob({ name, actor, text, schedule?, intervalSec? })``:
     validates ``name``, ``text``, ``schedule`` (via ``cron-parser``) or
     ``intervalSec`` (>= 10), resolves target Actor via ``resolveTarget``,
     removes any existing Heartbeat with the same ``name``, schedules a
     ``oneTime`` AHP automation via ``automations.schedule``, and returns
     ``{ id, name, actor, nextRunAt }``.
   * ``jarvis_removeJob({ name })``: invokes the coordinated cancellation path
     (``SPEC_AUT_SCHEDULERLOOP``) for all workspace-owned Heartbeats matching
     ``jarvis.heartbeatName`` or ``id`` — marking matching logical ``id``s in
     ``cancellingIds``, awaiting local in-flight re-arms across convergence
     loop iterations, removing **every** matching entry (**including** any
     orphaned ``jarvis.tombstone === true`` rows left by an interrupted prior
     cancellation), burning each cancelled non-tombstone Heartbeat's
     deterministic next successor identity
     ``successorResource(id, maxRunCount + 1)`` via a far-future ``oneTime``
     tombstone ``schedule()`` + immediate ``remove()`` (handling
     ``already exists`` by removing that concurrent successor and advancing
     ``maxRunCount``, and treating ``already been used`` as already burned) so
     another same-workspace client observing the same completion cannot re-arm
     after removal, verifying ``automations.isAvailable()`` after awaiting and
     before returning, propagating any Host rejection or disconnect as
     ``{ error }``, and returning ``{ status: 'removed' }`` only once zero
     matching rows (**including** tombstones) remain in the Host catalog and
     any required next successor identity is burned and removed (or
     ``{ status: 'not_found' }`` if none existed).


.. spec:: List Jobs LM+MCP Tool
   :id: SPEC_AUT_LISTJOBS_TOOL
   :status: implemented
   :details: REQ_AUT_LISTJOBS_TOOL; REQ_ENG_TOOLREF
   :links: SPEC_COM_AUTOMATIONS; SPEC_ENG_REGISTER_TOOL

   **Description:**
   ``jarvis_listJobs`` is registered once through ``engine.registerTool()``
   and reads ``automations.list({ kind: 'heartbeat' })`` filtered through
   ``isScheduledHeartbeat`` (excluding transient ``jarvis.runNow === true``
   entries), returning
   ``{ jobs: [{ id, name, actor, schedule, intervalSec, enabled, nextRunAt, runCount }] }``.


.. spec:: List Available Language Models Command and Tool
   :id: SPEC_AUT_LISTMODELS
   :status: implemented
   :details: REQ_AUT_LISTMODELS; REQ_ENG_TOOLREF
   :links: SPEC_ENG_REGISTER_TOOL

   **Description:**
   ``packages/core/src/engine/core/modelCatalog.ts`` provides
   ``listAvailableModels()``, ``toModelEntries()``, and ``formatModelEntry()``
   (extracted from the retired ``heartbeat.ts`` so ``SPEC_ACTOR_CREATE``,
   ``SPEC_ACTOR_CREATETOOL``, ``jarvis.listModels``, and ``jarvis_listModels``
   continue working without ``heartbeat.ts``).

   * Command ``jarvis.listModels`` writes available ``vendor`` / ``model``
     pairs to the shared ``Jarvis`` log channel.
   * Tool ``jarvis_listModels`` (registered via ``engine.registerTool``, LM
     and MCP) takes no input and returns the JSON array of
     ``{ vendor, model }`` queried fresh from ``vscode.lm.selectChatModels()``.


.. spec:: Legacy Load-Time Validation (Retired)
   :id: SPEC_AUT_HEARTBEAT_LOAD_VALIDATION
   :status: implemented
   :details: REQ_AUT_HEARTBEAT_LOAD_VALIDATION
   :links: SPEC_AUT_JOBREG

   **Description:**
   Retired with ``heartbeat.yaml``; replaced by target validation in
   ``SPEC_AUT_REGISTERJOB_VALIDATION``.


.. spec:: Legacy Queue Step Fire-Time Skip (Retired)
   :id: SPEC_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR
   :status: implemented
   :details: REQ_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR
   :links: SPEC_AUT_EXECUTOR

   **Description:**
   Retired with legacy ``queue`` steps in ``heartbeat.ts``.


.. spec:: ``jarvis_registerJob`` Target Validation
   :id: SPEC_AUT_REGISTERJOB_VALIDATION
   :status: implemented
   :details: REQ_AUT_REGISTERJOB_VALIDATION
   :links: SPEC_AUT_JOBREG; SPEC_AUT_HEARTBEAT_RESOLVER_REUSE

   **Description:**
   ``createRegisterJobHandler`` resolves the ``actor`` parameter via the shared
   ``resolveTarget`` callback (backed by ``ActorScanner.resolveAddress`` +
   ``AhpClient.resolveActorTarget``) and returns an explicit error before
   calling ``automations.schedule`` if the Actor is unknown or ambiguous.


.. spec:: Shared Resolver Reuse for Heartbeat Validation
   :id: SPEC_AUT_HEARTBEAT_RESOLVER_REUSE
   :status: implemented
   :details: REQ_AUT_HEARTBEAT_RESOLVER_REUSE
   :links: SPEC_COM_AUTOMATIONS

   **Description:**
   Both Reminders (``SPEC_MSG_REMINDERSTOOLS``) and Heartbeats
   (``SPEC_AUT_JOBREG``) resolve their target Actor through the exact same
   ``AhpClient.resolveActorTarget`` helper.


.. spec:: Legacy Command Step Soft-Skip (Retired)
   :id: SPEC_AUT_HEARTBEAT_COMMAND_SOFTSKIP
   :status: implemented
   :details: REQ_AUT_JOBEXEC
   :links: SPEC_AUT_EXECUTOR

   **Description:**
   Retired with ``heartbeat.ts`` command steps.


.. spec:: Legacy Step Output Variable Capture (Retired)
   :id: SPEC_AUT_STEP_OUTPUT_VARS
   :status: implemented
   :details: REQ_AUT_STEP_OUTPUT_VARS
   :links: SPEC_AUT_EXECUTOR

   **Description:**
   Retired with ``heartbeat.ts``.
