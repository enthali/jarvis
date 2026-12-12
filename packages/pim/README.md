# Jarvis PIM

> **EXPERIMENTAL.** Email triage is not part of a Jarvis PIM release; it
> remains in an externally maintained skill.

Jarvis Personal Information Manager — provider-agnostic categories, tasks and
Actor mail indicators.

Adds a **Categories** view to the Jarvis sidebar, a custom Task Editor for
`.jarvis-task` files, and provider-driven flag and mail icons on Actor nodes.
Provider extensions register capabilities through `JarvisPimApi`.

## Features

- **Categories** view — appears when at least one category provider is registered
- **Task Editor** — custom editor for `.jarvis-task` files
- **Mail indicators on Actors** — registered mail providers supply unread and flag state for matching Actor names; PIM merges providers into one indicator per Actor.

## Configuration

Provider configuration belongs to each provider extension. For classic Outlook
COM, install `enthali.jarvis-pim-outlook-com`.

## Requirements

- `enthali.jarvis-core` (Jarvis Core) must be installed.
