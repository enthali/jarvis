Automation User Stories
=======================

.. story:: Recurring Actor Heartbeats
   :id: US_AUT_HEARTBEAT
   :status: implemented
   :tracked_by: AREA_AUTOMATION
   :priority: optional
   :links: US_CFG_HEARTBEAT

   **As a** Jarvis User,
   **I want** to schedule recurring Heartbeats for an Actor so that the Actor
   is prompted on a recurring cadence in its own chat,
   **so that** Actors can perform periodic check-ins without manual prompting.

   **Acceptance Criteria:**

   * AC-1: A recurring Heartbeat can be registered for a target Actor with a
     name, prompt text, and either a recurring schedule or interval; each tick
     is delivered into the target Actor's chat with a clear Heartbeat label.
   * AC-2: After a Heartbeat tick completes, the next tick is automatically
     scheduled for the same Actor's chat according to its schedule or interval,
     and active Heartbeats survive VS Code restarts.
   * AC-3: All scheduled Heartbeats can be listed (name, target Actor, schedule
     or interval, active/paused state, next run time) and removed by name or
     identifier.
   * AC-4: Scheduled Heartbeats are visible both in the "Heartbeat" sidebar
     view and under the target Actor's foldable "Automations" node in the
     Actors view (each surface independently showable or hideable without
     affecting scheduling, re-arming, or delivery), showing active/paused state
     and next run time.
   * AC-5: An active Heartbeat can be paused (stopping future ticks while
     remaining visible as paused), a paused Heartbeat can be resumed (scheduling
     the next tick), and any Heartbeat can be cancelled or triggered
     immediately for a one-shot run without altering its recurring schedule.
   * AC-6: A status bar indicator shows the soonest active Heartbeat and its
     next fire time when at least one active Heartbeat exists.


.. story:: Discover Available Language Models
   :id: US_AUT_AGENTMODEL
   :status: implemented
   :tracked_by: AREA_AUTOMATION
   :priority: optional

   **As a** Jarvis User,
   **I want** to look up which language model vendors and models are currently
   available,
   **so that** I and my Actors can choose a valid model when creating Actors or
   configuring model-aware tooling. (Legacy Heartbeat agent steps are retired.)

   **Acceptance Criteria:**

   * AC-1: The User and Actors can retrieve the currently available language
     model vendors and models on demand.
   * AC-2: Each returned entry identifies only the vendor and model identifier
     as offered at call time, with no ambiguous display-only fields.


.. story:: Heartbeat Target Actor Validation
   :id: US_AUT_HEARTBEAT_VALIDATION
   :status: implemented
   :tracked_by: AREA_AUTOMATION
   :priority: optional
   :links: US_AUT_HEARTBEAT

   **As a** Jarvis User,
   **I want** invalid target Actors to be rejected immediately when registering
   a Heartbeat,
   **so that** misconfigured Heartbeats fail fast instead of failing silently
   later. (Legacy YAML queue steps are retired.)

   **Acceptance Criteria:**

   * AC-1: Registering a Heartbeat with an unknown or ambiguous target Actor is
     rejected immediately with a clear error and no Heartbeat is scheduled.
   * AC-2: A Heartbeat target Actor is valid under the exact same single
     Actor-resolution rule used for sending messages to an Actor.


.. story:: Heartbeats in the Jarvis Explorer
   :id: US_AUT_HEARTBEATTREE
   :status: implemented
   :tracked_by: AREA_AUTOMATION
   :priority: optional
   :links: US_EXP_SIDEBAR; US_AUT_HEARTBEAT; US_CFG_FEATURETOGGLES

   **As a** Jarvis User,
   **I want** the Heartbeat view in the Jarvis sidebar to show active and
   paused Heartbeats and take me straight to the target Actor's chat,
   **so that** I can inspect and control recurring Actor Heartbeats without
   searching through config files.

   **Acceptance Criteria:**

   * AC-1: The Heartbeat view is shown while the Heartbeat feature is enabled
     (``US_CFG_FEATURETOGGLES``) and the Heartbeat view is not hidden by the
     User (hiding the view does not disable Heartbeats).
   * AC-2: Clicking a Heartbeat node opens or focuses the target Actor's chat.
      Clicking only navigates: the Heartbeats and the tree stay unchanged.
   * AC-3: A "Collapse All" button in the title bar of the Heartbeat view
      collapses every expanded node in one click without mutating state.
   * AC-4: Each active Heartbeat shows its next run time at the very start of its
     entry, so that the time stays readable in a narrow sidebar; the exact time and
     the schedule are available on hover.
