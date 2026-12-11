---
applyTo: "**"
---
# Resource Mutex Rules

- Acquire a declared resource with `jarvis_acquireResource(resource, reason?)` before touching it.
- For interchangeable resource pools, request members one by one and stop as soon as one is acquired; if a member returns `queued`, keep trying the remaining unrequested members before going idle. Go idle only when none remain and every requested member is `queued`.
- When a pool member is granted, retain one held member and call `jarvis_releaseResource` on every other requested member to clear leftover queues and extra holds.
- Resource ownership is exclusive. On `queued`, end the turn cleanly, stay idle, and never poll.
- When promoted, process the direct Resource wake-up in the chat; if it remains only in the inbox, receive it with `jarvis_receiveMessage` before continuing.
- Release the resource with `jarvis_releaseResource(resource)` as soon as the work is committed or aborted.
