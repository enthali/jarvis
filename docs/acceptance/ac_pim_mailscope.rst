Mail Scope Acceptance Criteria
==============================

These criteria validate that Outlook mail can belong to an Actor by folder, by
category or by both, against a real Outlook (``AREA_PIM``).

**Setup:** As for ``AC_PIM_MAILREAD_JOURNEY``: a disposable Extension
Development Host with ``packages/core``, ``packages/pim`` and
``packages/pim-outlook-com`` enabled, ``jarvis.outlook.enabled`` set to ``true``
and the ACTORS view open. Outlook Classic is running with an Inbox that has the
direct subfolder ``Test1`` and a subfolder ``Archive`` with a subfolder
``Old``. Create, outside the repository, five test mails: A1 in ``Test1``, A2 in
the Inbox, A3 in ``Archive/Old`` and A4 in the Inbox, all unread, and A5 in the
Inbox, with one personal category ``Private`` on A4. The Actor ``Test1`` exists.
Use test mails only.

.. ac:: Mail follows the folder and category choices
   :id: AC_PIM_MAILSCOPE_JOURNEY
   :status: approved
   :validates: US_PIM_MAILSCOPE

   **Given** ``jarvis.outlook.scope.useFolders`` ``true`` and
   ``jarvis.outlook.scope.useCategories`` ``false`` (the defaults)

   1. **When** I ask the Actor ``Test1`` to list its unread mail and click Refresh
      in the ACTORS view
      **Then** it lists A1 only and ``Test1`` shows the mail icon; no category
      ``* Test1`` exists in the Outlook category list.
   2. **When** I set ``useCategories`` to ``true`` and wait up to 2 minutes
      **Then** A1 carries the category ``* Test1`` and stays in ``Test1``; A2
      to A5 are unchanged; the category ``Private`` on A4 is unchanged. Listing
      (open-flag, unread or unfiltered) or searching scope ``@Inbox`` never
      returns A1 from direct child folder ``Test1`` (even without a category),
      while A2, A4, A5 and uncategorized mail in ``Archive/Old`` remain visible
      in ``@Inbox`` (``REQ_OLK_SCOPEMODE`` AC-12).
   3. **When** I add the category ``* Test1`` to A3 (in ``Archive/Old``) by
      hand and ask ``Test1`` to list its unread mail
      **Then** it lists A1 and A3, and A3 reports the scope ``Test1``; after the
      next sync A3 is in the folder ``Test1`` and still unread.
   4. **When** I set ``useFolders`` to ``false``, add ``* Test1`` to A2 by hand
      and wait up to 2 minutes
      **Then** A2 stays in the Inbox, ``Test1`` lists A1, A2 and A3, and nothing is
      moved.
   5. **When** I ask ``Test1`` to assign A5 to ``Test1`` with ``jarvis_pim_mail``
      **Then** A5 carries ``* Test1`` and stays in the Inbox; a repeated
      request changes nothing.
   6. **When** I set ``useFolders`` back to ``true``, set ``useCategories`` to
      ``false`` and wait
      **Then** no category is removed and no mail is moved; ``Test1`` lists the
      mail of its folder only.
   7. **When** I set both settings to ``false``
      **Then** one warning message appears, both settings keep the value I gave
      them, and the mail of ``Test1`` is still found by its folder.
   8. **When** I set ``useCategories`` to ``true`` and, while the first pass of a
      folder with more than 30 unlabelled mails runs, I ask an Actor to list its
      mail and then switch ``useCategories`` off and on again
      **Then** the list answers within seconds, and the pass restarts and ends
      with every mail of the folder labelled. If no such folder is available this
      step is recorded NOT RUN.

   **User validation:** the User confirms in step 2 and 3 in Outlook that no
   category other than ``* Test1`` was created or changed, and that Drafts,
   Sent Items, Deleted Items and Junk are unchanged.
