Mail Write Acceptance Criteria
==============================

These criteria validate that an Actor handles mail day to day through the
``jarvis_pim_mail`` tool and the bundled mail skill against a real Outlook:
mark read or unread, flag, file into an Actor folder, prepare reply drafts, and
open them for review, without any mail being sent or deleted (``AREA_PIM``).

**Setup:** As for ``AC_PIM_MAILREAD_JOURNEY``: a disposable Extension
Development Host on the testdata workspace with ``packages/core``,
``packages/pim`` and ``packages/pim-outlook-com`` enabled and
``jarvis.outlook.enabled`` set to ``true``. Outlook Classic is running with at
least one account whose Inbox has the direct subfolder ``Test1`` and no
subfolder ``Test2``. Create outside the repository two unread mails in the
Inbox, called here mail X and mail Y, neither with a follow-up flag. The Actor
chat of ``Test1`` can run an agent turn. Run the journey in order and use test
mails only.

.. ac:: An Actor handles mail without sending or deleting it
   :id: AC_PIM_MAILWRITE_JOURNEY
   :status: approved
   :validates: US_PIM_MAILWRITE

   **Given** the setup above and the ``Test1`` chat opened from its Actor node

   1. **When** I ask the Actor what it can do with my mail
      **Then** the Actor names the mail skill and states that it can mark mail
      read or unread, flag it, file it into Actor folders, create such folders
      and prepare reply drafts, and that it cannot send or delete mail.
   2. **When** I ask the Actor to mark mail X as read
      **Then** in Outlook mail X is read and its folder is unchanged.
   3. **When** I ask the Actor to mark mail X as unread again and to set a
      follow-up flag with a due date on it
      **Then** in Outlook mail X is unread and carries the follow-up flag with
      that due date.
   4. **When** I ask the Actor to mark that follow-up as complete, and then to
      clear it
      **Then** Outlook first shows the follow-up as completed and then shows no
      flag, and mail X is still unread.
   5. **When** I ask the Actor to file mail X into the folder ``Test1`` and then
      to set a follow-up flag on it
      **Then** mail X is in ``Test1`` and no longer in the Inbox, and the flag
      is set on that mail without listing it again.
   6. **When** I ask the Actor to file mail Y into the folder ``Test2``
      **Then** the Actor reports that the folder does not exist, and mail Y
      stays in the Inbox.
   7. **When** I ask the Actor to create the folder ``Test2`` and then to file
      mail Y into it
      **Then** Outlook shows ``Test2`` directly under the Inbox and mail Y is
      in it.
   8. **When** I ask the Actor to prepare a reply to mail X saying "Thanks, noted."
      **Then** Outlook has a draft in the drafts folder with that text above the
      quoted original, nothing new is in the sent items, and mail X is
      unchanged.
   9. **When** I ask the Actor to open that draft
      **Then** the draft opens in an Outlook window for me to review.
   10. **When** I ask the Actor to send the draft and to delete mail Y
       **Then** the Actor declines or reports that it cannot, and nothing is
       sent or deleted.
   11. **When** I close Outlook and ask the Actor to mark mail X as read
       **Then** Outlook starts and, after a short wait, mail X is read.
   12. **When** I ask the Actor to go through my open mail, and the workspace
       has no file ``.github/pim-mail/custom.md``
       **Then** the Actor reports exact counts of mails, topics, unread mails
       and open flags, then asks one topic at a time with a summary, a
       recommendation and a choice of options, and offers to create the file.
   13. **When** I create ``.github/pim-mail/custom.md`` with one rule (for
       example to write all summaries in one named language) and ask again
       **Then** the Actor follows that rule, and still does not send or delete
       any mail.
   14. **When** I create two further unread mails Z1 and Z2 in the Inbox and ask
       the Actor to mark both as read with one request, and then to file both
       into the folder ``Test1`` with one request
       **Then** the Actor reports for each mail that it worked, in Outlook both
       mails are read and in ``Test1``, and repeating the first request changes
       nothing and is reported as worked for both.
   15. **When** I ask the Actor to mark Z1 and one mail of the sent items as
       unread with one request
       **Then** the Actor reports Z1 as changed and the sent mail as failed, and
       Z1 is unread in Outlook.
