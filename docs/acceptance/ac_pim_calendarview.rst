Calendar View Acceptance Criteria
=================================

These criteria validate that the User can open the calendar in an editor tab in
five views against a real Outlook, with Outlook category colours, filters, extra
time zones and the Actor actions, and that it looks and behaves like the approved
prototype in everything except the writing functions (``MOD_PIM``).

**Setup:** As for ``AC_PIM_CALENDAR_JOURNEY``: a disposable Extension
Development Host on the testdata workspace with ``packages/core``,
``packages/pim`` and ``packages/pim-outlook-com`` enabled and
``jarvis.outlook.enabled`` set to ``true``; Outlook Classic running with the
test calendar described there (series ``S`` with a moved and a deleted
occurrence, all-day ``A``, appointment ``N`` with the categories ``Customer`` and
``Jarvis: Test1``, private ``P``, meeting ``M`` with two attendees, and the
``Team`` calendar). In Outlook the category ``Customer`` has a colour (for
example orange) and ``Workshop`` another (for example green); ``S`` carries
``Workshop``, ``M`` has an attachment and a Teams meeting link as its location,
and a second appointment ``X`` in ``W`` has no category. The Actor ``Test1``
exists and its chat can receive a message. Open the approved prototype
``actor-context/jarvis/Lab/Research/calendar-prototype/index.html`` in a
browser next to the host window as the visual oracle. Use test data only.

.. ac:: The User sees the calendar like the prototype and works with it
   :id: AC_PIM_CALENDARVIEW_JOURNEY
   :status: approved
   :validates: US_PIM_CALENDARVIEW

   **Given** the setup above and the week ``W`` of the test calendar

   1. **When** I run ``Jarvis: Open Calendar`` from the Command Palette
      **Then** a tab ``Calendar`` opens in Work Week on today with the toolbar
      (Today, previous, next, the range title, the search field, the view menu,
      Refresh), the filter bar, the all-day strip and the hour grid with 08:00
      to 18:00 shaded, today's column tinted and a line with a dot at the
      current time; running the command again shows the same tab.
   2. **When** I go to ``W`` and compare with the prototype Work Week
      **Then** all-day bars, event blocks, side-by-side overlaps, shadows, the
      left stripe (solid for busy, hatched for tentative, open for free, purple
      for out of office), the strike-through of a declined event, the two-line
      titles and the hover lift look and are arranged as in the prototype.
   3. **When** I look at the colours
      **Then** ``N`` has the colour of ``Customer``, ``S`` the colour of
      ``Workshop``, ``X`` a neutral colour, and ``N`` shows the badge ``@Test1``
      whatever its colour; ``M`` shows the online and the attachment mark and
      ``P`` the lock mark.
   4. **When** I look at ``S``
      **Then** it appears on each day of ``W`` where it occurs, the moved
      occurrence at its new time, the deleted one not at all; ``A`` is a bar in
      the strip.
   5. **When** I choose Day, Week, Month and Schedule from the view menu, and with
      the keys 1 to 5
      **Then** each view appears as in the prototype: Week with Saturday and
      Sunday, Month with up to four events per day and ``+n more`` (a click on
      the number or on ``+n more`` opens that Day), Schedule with one lane for
      ``Test1`` and an ``Unassigned`` lane only (no empty lanes), bars coloured
      by category.
   6. **When** I use previous, next, Today and the keys left, right and T in each
      view
      **Then** the period moves by a day, a week or a month as the view needs and
      the title always names it.
   7. **When** I click the title
      **Then** a month calendar opens with week numbers, the days of the shown
      range highlighted, marks on days with events, month and year switches and
      Jump to Today; choosing a day or a week number goes there; Escape closes it.
   8. **When** I click a day header in Work Week
      **Then** that Day opens.
   9. **When** I open the Categories menu, choose ``Customer`` only, then use
      Only in view, All and None
      **Then** the calendar shows only matching events, the counts and the badge
      ``n/N`` are right, and ``<shown> / <total> in view`` follows.
   10. **When** I click the quick pill ``@Test1``, then click it again, then pin
       an Actor with the star, then press Reset
       **Then** the first click shows only ``Test1`` events, the second restores
       them, the pinned Actor stays in the quick bar when I change the week, and
       Reset clears every filter and the search.
   11. **When** I type ``team`` and ``cust`` in the search field
       **Then** only events whose subject, place, attendees, categories or Actor
       contain the text remain.
   12. **When** I narrow the VS Code window until the quick pills no longer fit
       **Then** pills disappear one by one and the filter bar never shows a
       horizontal scrollbar.
   13. **When** I add the zone ``New York`` and ``Tokyo`` with ``+``, change one
       and remove the other
       **Then** extra hour label columns appear left of the local one with the
       right hours (09:00 in Berlin is 03:00 in New York) and ``+1d`` where the
       date differs, and the events stay where they were.
   14. **When** I point at ``N``
       **Then** a tooltip follows the pointer and stays on screen with subject,
       date and time, category and Actor, availability, place and attendees.
   15. **When** I click ``M``
       **Then** a side panel slides in with time, place and the online mark,
       organizer, my answer, categories, the description, both attendees and the
       attachment mark, two Actor rows and an Open in Outlook button, and no
       field can be edited; Escape closes it.
   16. **When** I click Open in Outlook in the panel of ``N``, and again from the
       right-click menu of ``N``
       **Then** ``N`` opens in Outlook each time and nothing about ``N`` changes.
   17. **When** I click ``Open @Test1 chat`` in the panel and in the right-click menu
       **Then** the chat of ``Test1`` comes to the foreground and a message line
       confirms it.
   18. **When** I click ``Ask @Test1 - Prepare meeting`` for ``N``
       **Then** the chat of ``Test1`` comes to the foreground, ``Test1`` receives one
       message ``Prepare meeting: <subject> (<date and time>...)``, and a message
       line says so; for ``X`` (no Actor) both Actor actions are disabled.
   19. **When** I open a day with no events
       **Then** the tab says that nothing is planned and shows no error.
   20. **When** I close Outlook and press Refresh, then start Outlook and press
       Refresh
       **Then** with Outlook closed the tab shows a failure message with Retry and
       no list presented as complete; after the restart it shows the events again.
   21. **When** I set ``jarvis.outlook.enabled`` to ``false``, reload the window and
       open the calendar
       **Then** the tab opens and says how to enable a calendar source.
   22. **When** I reload the window with the tab open in Week with a filter, a pinned
       Actor and an extra zone
       **Then** the tab comes back with the same view, date, filter, pin and zone.
   23. **When** I switch the theme to light and to high contrast
       **Then** the toolbar, filter bar, grid and events stay legible.
   24. **When** I look for any way to create, move, resize, delete, edit or answer an
       event
       **Then** there is none in the tab.

   **User validation:** the User judges steps 2, 3, 5 and 15 against the prototype
   and records any deviation beyond the list in ``SPEC_PIM_CALENDARVIEW``.
