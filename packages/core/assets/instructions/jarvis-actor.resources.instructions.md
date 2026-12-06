---
applyTo: "**"
---
# Resource Mutex Rules

- Acquire a declared resource with `jarvis_acquireResource(resource, reason?)` before touching it.
- Resource ownership is exclusive. On `queued`, end the turn cleanly, stay idle, and never poll.
- When promoted, read the wake-up message from `Resource` with `jarvis_receiveMessage` before continuing.
- Release the resource with `jarvis_releaseResource(resource)` as soon as the work is committed or aborted.
