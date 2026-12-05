// Implementation: SPEC_FLOW_REQUEUE
// Requirements: REQ_FLOW_REQUEUE
//
// Local on purpose: core and flow are bundled separately, so flow cannot import core's appendMessage.

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export interface QueuedMessageCopy {
    destination: string;
    sender: string;
    text: string;
    timestamp: string;
}

/**
 * Publishes a copy of `entry` as one new file `<timestampSafe>-<uuid>.json` in `inboxDir`, atomically
 * (hidden tmp file, then rename). Foreign-workspace destinations are rejected before any write;
 * otherwise destination, sender, text and timestamp are kept verbatim and archive/ is never touched.
 * Returns the new file name.
 */
export async function requeueToInbox(inboxDir: string, entry: QueuedMessageCopy): Promise<string> {
    if (entry.destination.includes(':')) {
        throw new Error(`Cannot requeue a message addressed to another workspace: ${entry.destination}`);
    }
    const filename = `${entry.timestamp.replace(/[^0-9A-Za-z.\-_]/g, '-')}-${crypto.randomUUID()}.json`;
    await fs.promises.mkdir(inboxDir, { recursive: true });
    const tmp = path.join(inboxDir, `.${filename}.tmp`);
    const body: QueuedMessageCopy = { destination: entry.destination, sender: entry.sender, text: entry.text, timestamp: entry.timestamp };
    await fs.promises.writeFile(tmp, JSON.stringify(body, null, 2));
    await fs.promises.rename(tmp, path.join(inboxDir, filename));
    return filename;
}
