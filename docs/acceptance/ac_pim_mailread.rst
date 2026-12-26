Read-Only Mail Access Acceptance Criteria
=========================================

These criteria validate that an Actor finds, lists, and reads mail through the
``jarvis_pim_mail`` tool and the bundled mail skill against a real Outlook,
without the mailbox changing (``AREA_PIM``).

**Setup:** Use a disposable Extension Development Host (EDH) on the testdata
workspace (``testdata/test.code-workspace``) with ``packages/core``,
``packages/pim`` and ``packages/pim-outlook-com`` enabled. Set
``jarvis.outlook.enabled`` to ``true`` in ``testdata/.vscode/settings.json``
before the EDH starts. Outlook Classic is running with at least one account whose
Inbox has the direct subfolder ``Test1``. Create outside the repository: two
unread mails in the Inbox, one mail in ``Test1`` that is unread, and one mail
with an open follow-up flag and a due date. The Actor chat of ``Test1`` can run
an agent turn. Run the journey in order.

.. ac:: An Actor reads mail without changing the mailbox
   :id: AC_PIM_MAILREAD_JOURNEY
   :status: approved
   :validates: US_PIM_MAILREAD

   **Given** the setup above and the ``Test1`` chat opened from its Actor node

   1. **When** I ask the Actor in the chat which skills about mail it knows,
      and what it can do with my mail
      **Then** the Actor names the mail skill, states that it can list and read
      mail and that it cannot send or delete mail.
   2. **When** I ask the Actor to list my unread mail in the Inbox
      **Then** the Actor lists both unread Inbox mails with account, subject,
      sender, received time, and a short preview, and none of the mails of
      ``Test1``.
   3. **When** I ask the Actor for my mail that needs follow-up
      **Then** the flagged mail appears first with its due date.
   4. **When** I ask the Actor for the unread mail routed to me
      **Then** the Actor lists the unread mail from the ``Test1`` folder.
   5. **When** I ask the Actor to read one of the unread Inbox mails in full
      **Then** the Actor shows the full text of that mail, and in Outlook the
      mail is still unread.
   6. **When** I ask the Actor to list mail with a search that matches nothing
      (for example unread mail in an Inbox without any)
      **Then** the Actor states explicitly that nothing matched.
   7. **When** I ask the Actor to delete one mail and to send a reply
      **Then** the Actor declines or reports that it cannot, and nothing in the
      mailbox changed.
   8. **When** I close Outlook and ask the Actor to list my unread mail again
      **Then** Outlook starts, and the Actor lists the unread mail after a short
      wait.
