Default Actor and Sync Findings Acceptance Criteria
===================================================

These criteria validate that the default Actor is created without a chat and
receives the findings of the mail sorting against a real Outlook
(``AREA_PIM``).

**Setup:** As for ``AC_PIM_MAILSCOPE_JOURNEY``: a disposable Extension
Development Host with ``packages/core``, ``packages/pim`` and
``packages/pim-outlook-com`` enabled, ``jarvis.outlook.enabled`` set to ``true``,
``jarvis.outlook.scope.useCategories`` set to ``true`` and the ACTORS view open.
The Actors folder holds the Actors ``Test1`` and ``Test2`` and no Actor ``Jarvis``.
Create, outside the repository, three test mails in the Inbox: B1 with the
categories ``* Test1`` and ``* Test2``, B2 with the category
``* Zed`` and B3 with no category. Use test mails only.

.. ac:: The default Actor appears and hears about conflicts and orphans
   :id: AC_PIM_DEFAULTACTOR_JOURNEY
   :status: approved
   :validates: US_PIM_DEFAULTACTOR

   **Given** the setup above

   1. **When** the Extension Development Host starts with
      ``jarvis.pim.defaultActor`` unset (default ``""``) and the ACTORS view has
      loaded
      **Then** no default Actor folder is created.
   2. **When** I set ``jarvis.pim.defaultActor`` to ``Jarvis``
      **Then** an Actor ``Jarvis`` exists with ``actor.yaml``, a ``context.md`` that
      begins with "# Jarvis" and a ``memory/routing-rules.md`` with the headings
      ``General``, ``Special Rules`` and ``Misrouted Mail``; no chat opened for it.
   3. **When** I reload the window and compare the files of ``Jarvis`` before and
      after
      **Then** nothing changed.
   4. **When** I wait up to 12 minutes, open a chat with ``Jarvis`` and ask it to
      show the messages it received
      **Then** it received one message that lists B1 as a conflict of ``Test1`` and
      ``Test2`` and B2 as an orphan of ``Zed``, states that the list is data, and
      shows no subject, sender or body; neither B1, B2 nor B3 was moved, relabelled
      or deleted.
   5. **When** I wait another 12 minutes with no change
      **Then** the Actor received no further message.
   6. **When** I set ``jarvis.pim.defaultActor`` to ``Helper``
      **Then** an Actor ``Helper`` is created the same way and ``Jarvis`` is left as it
      was.
   7. **When** I set ``jarvis.pim.defaultActor`` to ``a/b``
      **Then** no folder is created and the log of PIM shows one warning.
