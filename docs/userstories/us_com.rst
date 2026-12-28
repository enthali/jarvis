Actor Communication User Stories
================================

.. story:: Actors Send and Receive Messages
   :id: US_COM_SEND
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: mandatory

   **As an** Actor,
   **I want** to send messages to other Actors and to receive messages sent to
   me,
   **so that** Actors can coordinate their work without the User relaying every
   message.

   **Acceptance Criteria:**

   * AC-1: An Actor can send a message to another Actor. The message waits for
     the receiver until the receiver has read it.
   * AC-2: A message reaches its receiver even when the receiver is not
     working at that moment.
   * AC-3: An Actor reads its waiting messages oldest first. A message that
     has been read is no longer waiting.
   * AC-4: Waiting messages survive a restart of the environment.
   * AC-5: The User can see which Actors have messages waiting and how many.
   * AC-6: The User can delete a waiting message.
   * AC-7: An Actor reaches an Actor of its own worktree by its name. It
     reaches an Actor of another worktree, or of the workspace itself, only by
     naming that worktree or the workspace explicitly. A name alone never
     reaches an Actor of another worktree.
   * AC-8: An Actor can send a message to an Actor in another known workspace on
     the same machine, including when that workspace is closed; the message
     waits until that workspace opens, and queuing is never reported as
     delivery. Concurrent sends do not overwrite each other, and concurrent
     receives never claim the same message.
   * AC-9: An Actor can send the same message to several Actors in one step;
     each recipient receives its own waiting message with the same sender and
     text, and the sender learns the outcome for every recipient.


.. story:: Messages Name Their Sender and Fail Visibly When Misaddressed
   :id: US_COM_SENDER
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: mandatory

   **As a** Jarvis User,
   **I want** every message to name its true sender, and a message to an
   unknown recipient to fail visibly,
   **so that** I can trust who a message is from and am never led to believe
   that a lost message was delivered.

   **Acceptance Criteria:**

   * AC-1: Every message shows who sent it. That is the one that really sent it,
     never one that the sending Actor only claims to be.
   * AC-2: Sending to an unknown receiver fails with an error that names the
     offending value and lists the valid ones. Nothing is queued.
   * AC-3: A reply to a message reaches the Actor that sent it, also when the
     replying Actor has a neighbour of the same name in another worktree or
     when the sender lives in another workspace on the same machine.
   * AC-4: When sending to several recipients, an invalid, unknown, ambiguous,
     or duplicate recipient fails the entire send visibly with the offending
     address named, and no recipient receives a message.


.. story:: Actors Find Other Actors
   :id: US_COM_FIND
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: required

   **As an** Actor,
   **I want** to find out which other Actors exist,
   **so that** I can address them without asking the User.

   **Acceptance Criteria:**

   * AC-1: An Actor can obtain the Actors it can address, each with its name
     and a short description.
   * AC-2: Each Actor obtained is named in a way that the asking Actor can use
     to address it, also when several worktrees have an Actor of the same name
     or when inspecting another known workspace on the same machine.
   * AC-3: An Actor can ask, in addition, for the complete definition of every
     Actor in its own workspace, as it is at the time of asking. Without that
     request it receives only the name and the short description, and the
     Actors of another known workspace are never described in more than name
     and short description.


.. story:: Messages Cannot Pose as the User
   :id: US_COM_AUTHORITY
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: mandatory

   **As a** Jarvis User,
   **I want** an Actor to be able to tell messages from other Actors apart from
   my own instructions,
   **so that** no message can give an Actor orders in my name.

   **Acceptance Criteria:**

   * AC-1: For everything that reaches an Actor, the Actor can tell whether it
     is an instruction of the User or the content of a message from another
     Actor.
   * AC-2: Every message delivered to an Actor carries unmistakable Jarvis
     framing naming its true sender and time, so message content is never
     presented as an unmarked instruction of the User.


.. story:: The User Controls Whether Messages Make Actors Act
   :id: US_COM_DELIVERY
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: required

   **As a** Jarvis User,
   **I want** incoming messages to be delivered directly to Actors
   automatically by default, with a direct way to pause and resume automatic
   delivery per Actor and to choose whether deliveries wait for an idle turn
   (batched while busy) or steer an active one,
   **so that** my Actors act on messages without extra round trips or per-Actor
   setup while I stay in control of when an Actor pauses or receives steering
   deliveries.

   **Acceptance Criteria:**

   * AC-1: Automatic delivery is active by default for every discovered Actor,
     including newly created Actors, without per-Actor opt-in.
   * AC-2: The User can pause automatic delivery for any Actor so incoming
     messages wait until the Actor reads them or the User triggers delivery, and
     can resume it at any time.
   * AC-3: Paused exceptions survive a restart.
   * AC-4: The User can choose whether automatic deliveries wait for an idle
     turn (default, combining messages that arrive while the Actor is busy into
     one waiting delivery in arrival order) or steer an active turn, without
     losing or duplicating waiting messages.
   * AC-5: A message whose earlier delivery did not lead to the Actor acting on
     it is delivered again, by automatic delivery after a short wait or at once
     when the User asks for delivery, so no message stays waiting silently. A
     message known to have been started on is not delivered again.
   * AC-6: When the chat of an Actor holds its waiting messages until I retry a
     failed request, they stay waiting there without being delivered again or
     doubled, the Actor shows as in error, and they are acted on when I retry.


.. story:: The User Can Follow Every Delivery and Review the History
   :id: US_COM_HISTORY
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: optional

   **As a** Jarvis User,
   **I want** to see every delivery and to review the history of all messages,
   **so that** I can follow what my Actors tell each other, also after the
   messages have been read or deleted.

   **Acceptance Criteria:**

   * AC-1: For every delivery the User can tell whether the receiving Actor was
     told that a message was waiting.
   * AC-2: Every message sent is kept in a history that reading or deleting a
     message never shortens.
   * AC-3: The User can find, back up and clear the history together with the
     other message data.
   * AC-4: Keeping the history is the User's choice. It is off by default.
   * AC-5: A delivery that did not reach the Actor is never silent: the User
     can find out from the record that it did not.


.. story:: The User Can Let Actor Sessions Run Without Approval Prompts
   :id: US_COM_SESSIONCONFIG
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: optional

   **As a** Jarvis User,
   **I want** to choose, with one setting each, whether Jarvis lets the sessions
   of my Actors approve their own tool calls and run outside the sandbox,
   **so that** my persistent Actors can work unattended when I accept that risk,
   and keep today's behaviour when I do not.

   **Acceptance Criteria:**

   * AC-1: Both choices are off by default. While they are off, Jarvis changes
     nothing about how an Actor session approves tool calls or whether it
     runs in the sandbox.
   * AC-2: When the User switches a choice on, the sessions of the Actors
     (new ones and existing ones) run with that choice the next time Jarvis
     opens or delivers to them.
   * AC-3: Switching a choice off again does not change sessions that already
     have it; the User reverses it there, in the session.
   * AC-4: A text that Jarvis schedules for an Actor (Reminder or Heartbeat)
     runs with the agent of the Actor, as every other text Jarvis writes does.


.. story:: An Actor's Chat Is Recognisable
   :id: US_COM_NAME
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: required

   **As a** Jarvis User,
   **I want** an Actor's chat to carry the Actor's name from the moment it
   exists,
   **so that** I always know whose chat I am looking at.

   **Acceptance Criteria:**

   * AC-1: A new chat of an Actor carries the Actor's name immediately.
   * AC-2: Opening an Actor finds its existing chat instead of creating a second
     one.
   * AC-3: When a chat is created for an Actor, the Actor knows who it is and
     where its memory is before it handles anything else (``US_ACTOR_ACTORS``
     AC-7).
