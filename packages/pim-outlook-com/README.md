# Jarvis PIM Outlook COM

EXPERIMENTAL — supplies classic Outlook COM category, task, and mail
providers to Jarvis PIM: Actor mail indicators and mail handling (read,
search subject/sender, read conversations and `@Sent` items read-only,
save attachments read-only without executing them, flag, file, reply drafts;
never send or delete) for the `#jarvis_pim_mail` tool.

Requires the `enthali.jarvis-pim` extension. Enable the providers with
`jarvis.outlook.enabled`; categories and tasks have independent toggles, and
changes take effect immediately without reloading the window. See the
[PIM guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/pim.md) for full details.

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `jarvis.outlook.enabled` | `false` | Enable Outlook COM integration (Windows + Outlook Classic). When disabled, no Outlook COM calls are made. |
| `jarvis.outlook.categories.enabled` | `false` | Enable the Outlook Categories integration (category provider and Categories view). Only effective when `jarvis.outlook.enabled` is `true`. |
| `jarvis.outlook.tasks.enabled` | `true` | Enable the Outlook Tasks integration. Only effective when `jarvis.outlook.enabled` is `true`. |
