# Jarvis PIM Outlook COM

ALPHA — supplies classic Outlook COM category, task, mail, and
calendar providers to Jarvis PIM: Actor mail indicators and mail
handling (read, search subject/sender, read conversations and `@Sent` items
read-only, save attachments read-only without executing them, flag, file, reply
and forward drafts; never send or delete) for `#jarvis_pim_mail`, plus
calendar access (`calendars`, `list` with recurring-series expansion
and `* <Actor>` category `scope`, `get`, `reveal`, and writing appointments, time zones and participant resolution: `create`, `update`, `delete`, Actor-Tag and categories; invitations, cancellations and answers go out only on your click in the Calendar view, never from a tool)
for `#jarvis_pim_calendar`.

Tasks come from the task lists of classic Outlook (including custom and shared
folders). Shared Microsoft To Do lists that exist only in the cloud are not
visible to classic Outlook COM and are therefore not offered.

Requires the `enthali.jarvis-pim` extension. Enable the providers with
`jarvis.outlook.enabled` (mail and calendar need no separate setting);
categories and tasks have independent toggles, and changes take effect
immediately without reloading the window. See the
[PIM guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/pim.md) for full details.

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `jarvis.outlook.enabled` | `false` | Enable Outlook COM integration (Windows + Outlook Classic). When disabled, no Outlook COM calls are made. |
| `jarvis.outlook.categories.enabled` | `false` | Enable the Outlook Categories integration (category provider and Categories view). Only effective when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.tasks.enabled` | `true` | Enable the Outlook Tasks integration. Only effective when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.scope.useFolders` | `true` | Recognise the mail of an Actor by the mail folder with the Actor's name directly under the Inbox. At least one of `useFolders` and `useCategories` must be on; if both are off, folders are used. Only effective when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.scope.useCategories` | `false` | Recognise the mail of an Actor by the Outlook category `* <Actor name>` on mail anywhere below the Inbox, and sort existing mail in the background. Jarvis creates and changes only these categories (older `Jarvis: <Actor name>` categories are left untouched); when both settings are on, the category wins over the folder. Turning it off removes nothing. Only effective when `jarvis.outlook.enabled` is `true`. |
