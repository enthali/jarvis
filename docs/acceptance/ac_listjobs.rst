List-Jobs Tool Acceptance Criteria
==================================

The ``jarvis_listJobs`` tool of the Automation module, which lets an agent read
the registered heartbeat jobs, executed by the User in an Extension Development
Host with the workspace ``testdata/test.code-workspace`` open, as one journey.

**Setup:** with an Actor chat available, register three AHP-backed Heartbeats
using ``jarvis_registerJob``: ``UAT active`` with ``intervalSec: 60``,
``UAT cron`` with ``schedule: "*/10 * * * *"``, and ``UAT paused`` which is
paused through the Heartbeat view after registration.

.. ac:: Journey: the job list through the language model tool and through MCP
   :id: AC_LISTJOBS_JOURNEY
   :status: approved
   :validates: US_AUT_HEARTBEAT

   **Given** the three jobs above, an agent chat in Agent mode, ``jarvis.mcp.enabled``
   set to ``true`` (the default is ``false``) and an MCP client such as GitHub
   Copilot connected

   1. **When** the tester sends the prompt ``Call jarvis_listJobs and show me
      the full result.``
      **Then** the JSON result lists the three automations with ``id``, ``name``,
      ``actor``, schedule or interval metadata, ``enabled``, ``nextRunAt`` and
      ``runCount``; the paused job is disabled and the other two have future
      ``nextRunAt`` values.
   2. **When** the tester calls ``jarvis_listJobs`` through the MCP interface
      **Then** the returned ``jobs`` array has the same jobs, with the same
      ``id``, ``name``, ``actor``, schedule metadata, ``enabled``, ``nextRunAt``
      and ``runCount`` values, as the result
      of step 1, with no job missing or added.
