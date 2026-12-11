Heartbeat Acceptance Criteria
=============================

The AHP-backed heartbeat scheduler, Heartbeat tree view, Actor ``Automations``
node and ``jarvis_registerJob`` / ``jarvis_removeJob`` / ``jarvis_listJobs``
tools, executed by the User in an Extension Development Host. The Agent Host
must support ``ahp-automations://`` and the target Actor chat must exist.

**Setup:** open a connected ``TestTarget`` Actor chat and choose a short
``intervalSec`` (minimum 10). Existing test Heartbeats are removed with
``jarvis_removeJob``. The Output Channel ``Jarvis`` is visible, and the
Heartbeats and ACTORS views are open.

.. ac:: Journey: an Actor Heartbeat is registered, listed, fired once and removed
   :id: AC_HEARTBEAT_RUN_JOURNEY
   :status: approved
   :validates: US_AUT_HEARTBEAT

   **Given** no Heartbeat named ``UAT heartbeat``

   1. **When** the tester calls ``jarvis_registerJob`` with
      ``name: UAT heartbeat``, ``actor: TestTarget``, ``text: Review``, and
      ``intervalSec: 60``
      **Then** the result names the generated id, Actor and future
      ``nextRunAt``; the Heartbeat view and ``TestTarget``'s ``Automations``
      node show one enabled entry.

   2. **When** the tester clicks the Heartbeat's ``$(play)`` action
      **Then** the target chat receives ``[Jarvis Heartbeat] Review`` once, and
      ``jarvis_listJobs`` later shows the stable id/name with a ``runCount``.

   3. **When** the tester calls ``jarvis_removeJob`` for ``UAT heartbeat``
      **Then** the result is ``removed`` and the entry disappears from both
      views; repeating removal returns ``not_found``.

.. ac:: Journey: a Heartbeat self-rearms on completion
   :id: AC_HEARTBEAT_STEPS_JOURNEY
   :status: approved
   :validates: US_AUT_HEARTBEAT

   **Given** a registered Heartbeat ``UAT rearm`` for ``TestTarget`` with
   ``intervalSec: 10``

   1. **When** the tester waits for three completed ticks
      **Then** ``TestTarget`` receives three ``[Jarvis Heartbeat]`` messages in
      the same existing chat, each separated by roughly ten seconds.

   2. **When** the tester calls ``jarvis_listJobs``
      **Then** ``UAT rearm`` still has the same id, name and Actor, while
      ``runCount`` is at least 3 and ``nextRunAt`` is in the future.

.. ac:: Journey: Heartbeat controls and the Actor Automations view stay in sync
   :id: AC_HEARTBEAT_VIEW_JOURNEY
   :status: approved
   :validates: US_AUT_HEARTBEAT

   **Given** one enabled Heartbeat and one paused Heartbeat in the Heartbeat
   view, with ``TestTarget`` expanded in ACTORS

   1. **When** the tester pauses, resumes and cancels a Heartbeat from either
      view
      **Then** the same AHP automation changes in both views: paused entries
      show ``⏸``, resumed entries show a future next run, and cancelled entries
      disappear.

   2. **When** the tester clicks a Heartbeat leaf
      **Then** the target Actor's existing chat is focused; no YAML file opens.

.. ac:: Journey: an agent registers, replaces, lists and removes a job
   :id: AC_HEARTBEAT_REGISTER_JOURNEY
   :status: approved
   :validates: US_AUT_HEARTBEAT; US_ACTOR_TREE

   **Given** a connected Agent chat

   1. **When** the tester calls ``jarvis_registerJob`` with a cron schedule
      **Then** ``jarvis_listJobs`` returns it with schedule metadata and a future
      ``nextRunAt``.

   2. **When** the tester registers the same name with ``intervalSec``
      **Then** exactly one entry remains, with the new interval and the same
      stable schedule name.

   3. **When** the tester calls ``jarvis_removeJob``
      **Then** ``removed`` is returned and a repeated call returns ``not_found``.

   4. **When** the tester changes ``jarvis.scanInterval`` and an Actor summary
      **Then** the ACTORS view still rescans independently of Heartbeat
      scheduling.
