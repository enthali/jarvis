---
applyTo: "**"
---
# Resource Mutex Rules

- Acquire a declared resource with `jarvis_acquireResource(resource, reason?)` before touching it.
- For interchangeable resource pools, request members one by one and stop as soon as one is acquired; if a member returns `queued`, keep trying the remaining unrequested members before going idle. Go idle only when none remain and every requested member is `queued`.
- When a pool member is granted, retain one held member and call `jarvis_releaseResource` on every other requested member to clear leftover queues and extra holds.
- Resource ownership is exclusive. On `queued`, end the turn cleanly, stay idle, and never poll.
- On a direct Resource wake-up in the chat, call `jarvis_listResources` once. If you are not the current holder, ignore the message. If you hold the resource and no longer need it for any work, release it immediately.
- Use the current reason, if available, to identify the work. If ownership or the active request is unclear, ask the User to clarify before using or releasing the resource. Do not poll.
- Release the resource with `jarvis_releaseResource(resource)` as soon as the work is committed or aborted.
