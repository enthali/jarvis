Unlocked Protected Mail Acceptance Criteria
===========================================

These criteria validate that an Actor reads a certificate-protected (S/MIME)
mail through the ``jarvis_pim_mail`` tool once the User has unlocked it in
Outlook, that only an explicit ``reveal`` with ``unlock: true`` makes Outlook
ask for the unlock or PIN, and that background reads never open a dialog
(``AREA_PIM``).

**Setup:** Use a disposable Extension Development Host (EDH) on the testdata
workspace (``testdata/test.code-workspace``) with ``packages/core``,
``packages/pim`` and ``packages/pim-outlook-com`` enabled. Set
``jarvis.outlook.enabled`` to ``true`` in ``testdata/.vscode/settings.json``
before the EDH starts. Outlook Classic is running with a mailbox created
outside the repository and with invented content only. The Inbox holds a normal
mail ``N``, **unread**, and two mails ``P`` and ``Q`` protected by a certificate
that needs a PIN, both **unread** and locked (this procedure needs a mail
certificate; stop and report when none exists). Note the read state of every
mail. The Actor chat of ``Test1`` can run an agent turn. Run the journey in
order.

.. ac:: An Actor reads protected mail only after the User unlocked it, and never causes a dialog on its own
   :id: AC_PIM_SMIMEUNLOCK_JOURNEY
   :status: approved
   :validates: US_PIM_MAILREAD

   **Given** the setup above and the ``Test1`` chat opened from its Actor node

   1. **When** I ask the Actor to list my newest Inbox mail and to read ``P``
      **Then** no PIN or unlock dialog appears in Outlook at any time; ``N`` is
      read normally; ``P`` and ``Q`` are listed without a preview and the Actor
      tells me they need my action in Outlook; it does not retry, and ``P`` and
      ``Q`` are still unread.
   2. **When** I open ``P`` in its own Outlook window, enter the PIN myself, and
      then ask the Actor to read ``P``
      **Then** the Actor quotes the text of ``P``; listing the Inbox again shows
      its preview; ``Q`` is still listed as needing my action; ``P`` keeps the
      read state it had before the Actor read it.
   3. **When** I close the window of ``P`` and ask the Actor to read ``P`` again
      **Then** the Actor reports that ``P`` needs my action again and no dialog
      appears; the Actor does not claim to have read it.
   4. **When** I ask the Actor to read ``Q`` and then say that I want ``Q``
      opened so that I can unlock it
      **Then** the first read fails without a dialog; only after my request does
      the Actor call ``reveal`` with ``unlock: true``, Outlook itself asks me for
      the PIN, and the Actor never sees or asks for the PIN.
   5. **When** I cancel the PIN dialog instead of entering the PIN, and then ask
      the Actor to read ``Q``
      **Then** the Actor reports that ``Q`` still needs my action; nothing is
      read; no further dialog opens.
   6. **When** I ask the Actor to mark ``P`` as read while its window is open
      **Then** the Actor refuses with the reason that a protected mail is not
      changed, and no dialog appears.
   7. **When** I ask the Actor to show ``N`` to me, with no mention of unlocking
      **Then** ``N`` opens in Outlook and no PIN dialog appears; ``N`` stays
      unread.

   **Observe** in step 4 that the PIN is typed only into Outlook; Jarvis, the
   Actor chat and the tool log never contain it. In step 2, note whether the
   unlocked ``P`` matches the listed item by ``EntryID``
   or ``PR_INTERNET_MESSAGE_ID`` (``REQ_OLK_MAILREAD`` AC-16) and whether its ``MessageClass`` changes after entering the PIN.
