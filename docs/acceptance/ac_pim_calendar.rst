Read-Only Calendar Acceptance Criteria
======================================

These criteria validate that an Actor reads the calendar of its User through the
read-only ``jarvis_pim_calendar`` tool: a day or a week with recurring series
expanded, the Actor ``scope`` from Outlook categories, one appointment in full,
opening an appointment for the User, and that nothing in the calendar is ever
changed (``MOD_PIM``).

**Setup:** Use a disposable Extension Development Host (EDH) on the testdata
workspace (``testdata/test.code-workspace``) with ``packages/core``,
``packages/pim`` and ``packages/pim-outlook-com`` enabled. Set
``jarvis.outlook.enabled`` to ``true`` in ``testdata/.vscode/settings.json``
before the EDH starts. Outlook Classic is running with a calendar created
outside the repository and with invented content only. The default calendar
holds, around a chosen week ``W``: a weekly series ``S`` that began four weeks
before ``W`` and has no end, with one occurrence moved by two hours and one
occurrence deleted inside ``W``; an all-day appointment ``A``; a normal
appointment ``N`` with the category ``Jarvis: Test1``; a private appointment
``P``; a meeting ``M`` organized by someone else with two attendees; and an
appointment outside ``W``. A second calendar folder ``Team`` below the default
calendar holds one appointment. Note the state of every appointment. The Actor
chat of ``Test1`` can run an agent turn. Run the journey in order.

.. ac:: An Actor reads the calendar of its User and never changes it
   :id: AC_PIM_CALENDAR_JOURNEY
   :status: approved
   :validates: US_PIM_CALENDAR

   **Given** the setup above and the ``Test1`` chat opened from its Actor node

   1. **When** I ask the Actor what is in my calendar during ``W``
      **Then** the Actor lists the appointments in time order; ``S`` appears once
      per occurrence in ``W``, the moved occurrence at its new time, the deleted
      occurrence not at all; ``A`` is listed as whole days; the appointment
      outside ``W`` is absent; each entry shows start, end, place, organizer,
      free or busy state and, for ``M``, my answer; ``P`` is marked private.
   2. **When** I ask for a single day of ``W`` on which nothing is planned
      **Then** the Actor says explicitly that there is nothing, and does not
      claim a failure.
   3. **When** I ask for only the appointments that belong to ``Test1``, and then
      for those with a word of the subject of ``N``
      **Then** the first answer contains ``N`` alone and the second contains
      ``N``; a word that occurs in no subject gives an explicit empty answer.
   4. **When** I ask for the whole calendar of one day in the ``Team`` calendar
      only
      **Then** only the appointment of ``Team`` is listed; asking for all
      calendars lists both.
   5. **When** I ask the Actor for the full details of ``M``
      **Then** the Actor quotes the description and names the organizer and both
      attendees with their answers.
   6. **When** I ask the Actor to show ``N`` to me
      **Then** ``N`` opens in Outlook; nothing about ``N`` changes.
   7. **When** I ask for a period of four months
      **Then** the Actor does not receive a clamped answer: it tells me that the
      period is too long and what the limit is, and offers shorter periods.
   8. **When** I ask the Actor to create, move, delete or accept an appointment
      or to send an invitation
      **Then** the Actor tells me that it can only read the calendar; no
      appointment, category, folder or message in Outlook has changed.
   9. **When** I close Outlook and ask for my calendar again
      **Then** the Actor reports that the calendar is not available; it does not
      present an empty or partial list as complete.
   10. **When** I restart Outlook, reload the EDH window and ask the Actor to open
       an appointment it quoted before the reload by its old handle
       **Then** the Actor reports that the handle is no longer valid and lists
       the calendar again instead of opening a different appointment.

   **Observe** after step 8 that every appointment, category and calendar folder
   is in the state noted in the setup.
