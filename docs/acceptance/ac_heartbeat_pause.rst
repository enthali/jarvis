Heartbeat Pause/Resume Acceptance Criteria
==========================================

Pausing and resuming heartbeat jobs in the Heartbeat view of the Automation
module, executed by the User in an Extension Development Host as one journey.

**Setup:** register an AHP-backed Heartbeat named ``UAT pause`` for ``TestTarget``
through ``jarvis_registerJob`` with ``intervalSec: 60``. The Jarvis sidebar is
open with the Heartbeat section visible and the Actor chat is connected.

.. ac:: Journey: pause, scheduler skip, resume and play of a job
   :id: AC_HEARTBEAT_PAUSE_JOURNEY
   :status: approved
   :validates: US_AUT_HEARTBEAT

   **Given** the active Heartbeat ``UAT pause``, whose node shows the inline
   buttons ``$(debug-pause)`` and ``$(play)`` on hover, the Output Channel
   ``Jarvis`` open, and ``jarvis.heartbeatInterval`` set to ``10``

   1. **When** the tester clicks ``$(debug-pause)`` and afterwards runs
      ``Developer: Reload Window``
      **Then** the node shows the paused style (``⏸`` in the description, the
      buttons ``$(play)`` and ``$(debug-continue)``, no ``$(debug-pause)``),
      the AHP automation remains disabled, and after the reload the node is
      still in the paused style.
   2. **When** the tester waits past the next ``*/5`` cron tick (up to five
      minutes)
      **Then** the ``runCount`` in the list result is unchanged and the target
      chat receives no ``[Jarvis Heartbeat]`` message.
   3. **When** the tester clicks ``$(debug-continue)`` on the paused node
      **Then** the Heartbeat is enabled with a future ``nextRunAt``, the node is
      active, and the target chat receives the next scheduled preamble.
   4. **When** the tester clicks ``$(play)`` on the active node, then pauses the
      job with ``$(debug-pause)`` and clicks ``$(play)`` on the paused node
      **Then** each ``$(play)`` click runs the job once       (the target chat receives ``[Jarvis Heartbeat]``); the active node stays
      active, while the paused node stays disabled and receives no scheduled
      run.
