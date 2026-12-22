// Implementation: SPEC_ACTOR_FILES
// Requirements: REQ_ACTOR_FILES_TREE

import * as fs from 'fs';
import * as path from 'path';

export interface ActorFileNode {
    kind: 'actorFile';
    filePath: string; // absolute
    label: string;     // basename
}

export interface ActorFileFolderNode {
    kind: 'actorFileFolder';
    folderPath: string; // absolute
    label: string;       // basename
}

/**
 * Alphabetical listing (files and folders sorted together, dotfiles
 * included) of one folder. Fail-open: an unreadable folder yields an empty
 * listing, never an error (SPEC_ACTOR_FILES).
 */
export async function listFolder(folder: string): Promise<(ActorFileNode | ActorFileFolderNode)[]> {
    let entries: fs.Dirent[];
    try {
        entries = await fs.promises.readdir(folder, { withFileTypes: true });
    } catch {
        return [];
    }
    return [...entries]
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
        .map(entry => {
            const fullPath = path.join(folder, entry.name);
            return entry.isDirectory()
                ? { kind: 'actorFileFolder' as const, folderPath: fullPath, label: entry.name }
                : { kind: 'actorFile' as const, filePath: fullPath, label: entry.name };
        });
}
