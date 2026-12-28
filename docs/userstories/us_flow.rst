Message Flow Visualization User Stories
========================================

.. story:: Message Flow Chord Diagram
   :id: US_FLOW_CHORDVIEW
   :status: implemented
   :tracked_by: AREA_FLOW
   :priority: optional
   :links: US_EXP_SIDEBAR; US_COM_SEND; US_MSG_EDITORPLACEMENT

   **As a** Jarvis User,
   **I want** an interactive diagram of inter-agent message flow (who sent
   what to whom, and how often), sourced from the existing message log,
   **so that** I can understand communication patterns between my sessions
   and actors at a glance, instead of reading raw JSON or scrolling through
   the Messages tree.

   **Acceptance Criteria:**

   * AC-1: A chord diagram shows sessions/actors as nodes arranged around a
     circle, with directional edges (source → destination) sized by message
     count.
   * AC-2: The diagram is opened from an icon button on the Messages tree
     view's title bar (or an equivalent command), as its own editor tab —
     it does not replace or compete with the Messages tree itself.
   * AC-3: A two-handle "time lens" control lets the user restrict the visible
     window to a sub-range of the loaded message history by position (newest
     ↔ oldest), with older messages within that window still fading visually
     relative to newer ones within it ("Fog of Time" gradient, preserved
     inside the lens window). The near-edge handle can either track the
     true-latest message live, or be pinned further back in history; the
     diagram does not require re-fetching data merely to move either handle.
   * AC-4: Hovering an edge or node shows a tooltip with the message count,
     time range, and a sample of the message text involved.
   * AC-5: Clicking an actor/session node opens that actor's chat, using the
     same predictable placement behavior as clicking it in the ACTORS tree
     (``US_MSG_EDITORPLACEMENT``).
   * AC-6: The diagram reflects new messages shortly after they are
     archived, without the user needing to manually refresh.
   * AC-7: The feature is delivered as a separate, optionally-installed
     add-on module — the core extension and other add-ons are unaffected if
     it is not installed.
   * AC-8: The user can expand how much message history is loaded (beyond
     the default cap) via an in-diagram control, without leaving the
     diagram or losing their current lens position.
   * AC-9: Actor labels around the diagram fit without being cut off at the
     pane edges whenever space permits; in a narrow pane where full labels
     would make the diagram too small to read, labels shorten cleanly with an
     ellipsis while hovering the actor still shows its full name.
   * AC-10: The diagram can be opened from the Command Palette in both classic
     VS Code editor windows and the VS Code Agents Window, without requiring a
     sidebar Messages view.
   * AC-11: While a diagram is open, changing the active workspace
     automatically reloads it for the active workspace — displaying the shared
     repository message history for a linked Git worktree, resetting its
     history cap and time lens when switching to a different repository, and
     showing a clean empty state without errors when no accessible workspace is
     active. In the VS Code Agents Window, returning to a session that
     previously had the diagram open restores it automatically; switching to a
     session without a saved diagram leaves it closed until opened from the
     Command Palette.
   * AC-12: Opening the diagram shows the most recent messages at once and
     does not make the editor unresponsive, however large the message history
     is.


.. story:: Message Log Viewer
   :id: US_FLOW_LOGVIEWER
   :status: implemented
   :tracked_by: AREA_FLOW
   :priority: optional
   :links: US_COM_SEND; US_EXP_SIDEBAR; US_FLOW_CHORDVIEW

   **As a** Jarvis User,
   **I want** a scrollable, newest-first viewer for the persistent message
   audit log (sender, recipient, timestamp, and word-wrapped content per
   entry) with the ability to redeliver a local entry,
   **so that** I can browse message history and recover/redeliver a
   specific message to its original recipient without hand-editing JSON
   files.

   **Acceptance Criteria:**

   * AC-1: The viewer is opened from an icon button on the Messages tree
     view's title bar (or an equivalent command), next to the chord
     diagram's button (``US_FLOW_CHORDVIEW`` AC-2), as its own editor tab.
   * AC-2: The list shows every entry from the persistent audit log,
     newest first; each entry shows sender, recipient, a formatted
     date/time (derived from the entry's ISO timestamp), and word-wrapped
     message content.
   * AC-3: The list refreshes by itself, with no toggle to operate: while
     scrolled to the very top, new entries appear at the top without the
     user doing anything; scrolling down freezes the list (no entries
     shift while reading).
   * AC-4: A "Jump to Top" button, visible only when not scrolled to the
     top, scrolls the list back to the top and resumes the automatic
     refresh at once.
   * AC-5: The user can redeliver a logged message addressed to a local
     recipient to its original recipient without creating a new entry in the
     message log; entries addressed to another workspace cannot be redelivered
     from the log.
   * AC-6: This feature is delivered as part of the existing jarvis-flow
     add-on (no new package) — the core extension and other add-ons are
     unaffected if jarvis-flow is not installed, consistent with
     ``US_FLOW_CHORDVIEW`` AC-7.
   * AC-7: The viewer can be opened from the Command Palette in both classic
     VS Code editor windows and the VS Code Agents Window, without requiring a
     sidebar Messages view.
   * AC-8: While a Message Log is open, changing the active workspace
     automatically reloads it for the active workspace — displaying the shared
     repository message history and redelivering local entries to that
     repository for a linked Git worktree, returning to the top and resuming
     live refresh when switching to a different repository, and showing a clean
     empty state without errors when no accessible workspace is active. In the
     VS Code Agents Window, returning to a session that previously had the
     Message Log open restores it automatically; switching to a session without
     a saved Message Log leaves it closed until opened from the Command
     Palette.
   * AC-9: Opening the viewer shows the newest entries at once and does not
     make the editor unresponsive, however large the message history is.
