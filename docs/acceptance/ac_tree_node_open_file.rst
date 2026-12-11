Tree Node Open Acceptance Criteria
==================================

These criteria validate navigation from Heartbeat/Reminder Automation leaves
and Message leaves of the Jarvis Explorer.

**Setup:** Use ``testdata/test.code-workspace`` in an Extension Development
Host. Register one Heartbeat for ``TestTarget`` and two pending messages for
``TestTarget``.

.. ac:: Clicking Automation and Message nodes opens the intended Actor or file
   :id: AC_EXP_OPENFILE_JOURNEY
   :status: approved
   :validates: US_AUT_HEARTBEATTREE; US_MSG_TREE

   **Given** the Heartbeat view shows the registered Heartbeat and the Messages
   view lists the two pending messages

   1. **When** the tester single-clicks the Heartbeat leaf
      **Then** the existing ``TestTarget`` chat is focused; no YAML file or
      warning is shown.

   2. **When** the tester single-clicks the first and then the second message
      node
      **Then** each opens its own ``inbox/*.json`` file at the start and no
      error notification appears.
