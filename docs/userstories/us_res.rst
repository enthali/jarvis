Resource Mutex User Stories
===========================

.. story:: Exclusive Shared Resource Coordination
   :id: US_RES_MUTEX
   :status: implemented
   :tracked_by: AREA_RESOURCES
   :relates_to: US_COM_DELIVERY
   :priority: mandatory

   **As an** Actor,
   **I want** deterministic exclusive locking with FIFO waiting and automatic
   wake-up on named shared resources,
   **so that** concurrent Actors coordinate access to shared branches,
   worktrees, or test environments without relying on prose discipline or
   polling.

   **Acceptance Criteria:**

   * AC-1: Requesting a free declared resource grants exclusive ownership
     immediately; requesting a resource held by another Actor places the
     requester at the end of a FIFO waiting queue and reports its position.
   * AC-2: Ownership is bound to the requesting Actor's own identity; repeating
     a request while already holding the resource clearly informs the Actor
     that it already owns it, and repeating while already waiting reports its
     current queue position.
   * AC-3: Only the current holder can release a held resource; releasing frees
     the resource or promotes the first waiting Actor in FIFO order and wakes
     it with a message from ``Resource``. Releasing while waiting removes the
     Actor from the queue; releasing when neither holding nor waiting succeeds
     harmlessly.
   * AC-4: Requesting or releasing an undeclared resource is rejected and lists
     the declared resources.
   * AC-5: Declared resources, current holders, and waiting queues survive a
     window reload and are shared across all worktrees of the workspace, and
     every resource operation is recorded for auditability.
   * AC-6: If I lose a grant while my delivery is paused, resuming delivery
     skips that obsolete wake-up and preserves my other messages.


.. story:: Resource Catalog And Guidance
   :id: US_RES_CATALOG
   :status: implemented
   :tracked_by: AREA_RESOURCES
   :priority: mandatory

   **As an** Actor,
   **I want** to list, declare, and remove named shared resources and always
   receive clear coordination rules plus an up-to-date catalog,
   **so that** every Actor knows which shared resources exist and how to
   acquire, wait for, and release them reliably.

   **Acceptance Criteria:**

   * AC-1: An Actor can list all declared resources together with their
     descriptions, current holders, and waiting queues.
   * AC-2: An Actor can declare a new resource with a unique name and a
     description, and can remove a declared resource only when it is neither
     held nor has waiting Actors.
   * AC-3: Every Actor receives stable guidance explaining when to acquire a
     shared resource, how to stay idle until woken when queued without polling,
     how to coordinate across a group of interchangeable resources, and when to
     release it.
   * AC-4: Every Actor sees an up-to-date list of declared resource names and
     descriptions that changes only when resources are created or deleted and
     remains outside version control.


.. story:: Resources Sidebar View
   :id: US_RES_VIEW
   :status: implemented
   :tracked_by: AREA_RESOURCES
   :relates_to: US_COM_DELIVERY; US_EXP_SIDEBAR
   :priority: mandatory

   **As a** Jarvis User,
   **I want** a dedicated Resources view in the Jarvis sidebar showing every
   declared resource, its holder, and its waiting queue with direct control
   actions,
   **so that** I can inspect who owns what at a glance and intervene when an
   Actor stalls.

   **Acceptance Criteria:**

   * AC-1: The Jarvis sidebar includes a Resources view listing every declared
     resource with its free or held status, or a clear empty notice when no
     resources are declared.
   * AC-2: For each held resource, the view displays the current holder, the
     optional reason, the acquisition time, and the ordered FIFO waiting queue.
   * AC-3: The User can force-release a held resource from the view, freeing it
     or promoting the first waiting Actor and waking it with a message from
     ``Resource``.
   * AC-4: The User can remove any waiting Actor from a resource's queue
     directly from the view.
