import { describe, expect, it } from 'vitest';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import {
    getAutoDeliveryPath,
    getDeliveryPausedPath,
    getLegacyAutoDeliveryPath,
    getWorkspaceRoot,
} from '../../packages/core/src/engine/core/configPaths';

describe('VS Code test workspace isolation', () => {
    it('keeps default delivery-state paths outside the live checkout and under the temp directory', () => {
        const root = getWorkspaceRoot();
        const checkout = path.resolve(__dirname, '..', '..');
        const temp = path.resolve(os.tmpdir());

        expect(root).toBe(vscode.workspace.workspaceFolders?.[0].uri.fsPath);
        expect(path.relative(checkout, path.resolve(root!))).not.toBe('');
        expect(path.relative(checkout, path.resolve(root!)).startsWith('..')).toBe(true);
        expect(path.relative(temp, path.resolve(root!)).startsWith('..')).toBe(false);
        for (const filePath of [getDeliveryPausedPath(), getAutoDeliveryPath(), getLegacyAutoDeliveryPath()]) {
            expect(path.relative(root!, filePath!)).not.toMatch(/^\.\./);
            expect(path.relative(checkout, path.resolve(filePath!)).startsWith('..')).toBe(true);
        }
    });
});
