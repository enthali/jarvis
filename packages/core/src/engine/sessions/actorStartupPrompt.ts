export const DEFAULT_INIT_PROMPT =
    `You are the Actor "\${name}".\n\n` +
    `Use only \`\${contextPath}\` as your persistent memory. Read it now.\n\n` +
    `Ensure it has a \`## Actor-Skills\` section near the top (create one if missing) with this line immediately under the heading and before any skill descriptions:\n` +
    `Before acting, read a matching linked \`SKILL.md\` in full — never rely on the index summary alone.\n` +
    `Preserve all existing skill links without losing or duplicating entries.\n\n` +
    `Store only long-lived items under Decision / Finding / Next.`;