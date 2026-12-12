// REQ_REL_UPDATEINSTALL AC-1, AC-2: selective install maps only supported extension IDs
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Readable } from 'stream';
import * as os from 'os';
import * as path from 'path';
import type * as vscode from 'vscode';

const VERSION = '99.0.0';
const assetNames = [
    `jarvis-${VERSION}.vsix`,
    ...['core', 'pim', 'pim-outlook-com', 'recorder', 'mcp', 'flow', 'kanban', 'suite', 'syspilot'].map(n => `jarvis-${n}-${VERSION}.vsix`),
];

let installedIds: string[] = [];
const downloadedUrls: string[] = [];
const mockShowInformationMessage = vi.fn();
const mockShowErrorMessage = vi.fn();
const mockExecuteCommand = vi.fn().mockResolvedValue(undefined);
const mockOpenExternal = vi.fn().mockResolvedValue(true);

vi.mock('vscode', () => ({
    Uri: { parse: (s: string) => ({ toString: () => s }), file: (s: string) => ({ fsPath: s }) },
    ProgressLocation: { Notification: 15 },
    extensions: { get all() { return installedIds.map(id => ({ id })); } },
    commands: { executeCommand: (...args: unknown[]) => mockExecuteCommand(...args) },
    env: { openExternal: (...args: unknown[]) => mockOpenExternal(...args) },
    window: {
        showInformationMessage: (...args: unknown[]) => mockShowInformationMessage(...args),
        showErrorMessage: (...args: unknown[]) => mockShowErrorMessage(...args),
        withProgress: (_o: unknown, task: () => Promise<void>) => task(),
    },
}));

vi.mock('https', () => {
    const get = (arg: unknown, optsOrCb: unknown, maybeCb?: unknown) => {
        const cb = (typeof optsOrCb === 'function' ? optsOrCb : maybeCb) as (r: unknown) => void;
        const isApi = typeof arg === 'object';
        if (!isApi) { downloadedUrls.push(arg as string); }
        const release = {
            tag_name: `v${VERSION}`,
            html_url: 'https://example.test/release',
            assets: assetNames.map(name => ({ name, browser_download_url: `https://example.test/${name}` })),
        };
        queueMicrotask(() => {
            const res = Object.assign(Readable.from([isApi ? JSON.stringify(release) : 'vsix']), {
                statusCode: 200, headers: {},
            });
            cb(res);
        });
        return { on: () => ({}) };
    };
    return { get, default: { get } };
});

import { checkForUpdates } from '../../packages/core/src/engine/core/updateCheck';

const context = { extension: { packageJSON: { version: '1.0.0' } } } as vscode.ExtensionContext;

beforeEach(() => {
    downloadedUrls.length = 0;
    vi.clearAllMocks();
    mockShowInformationMessage.mockImplementation((msg: string) =>
        Promise.resolve(msg.includes('is available') ? 'Download & Install' : undefined));
});

describe('REQ_REL_UPDATEINSTALL: installed extension mapping', () => {
    it('AC-1: a supported installed extension is matched to its asset and installed', async () => {
        installedIds = ['enthali.jarvis-core'];
        await checkForUpdates(context, true);
        expect(downloadedUrls).toEqual([`https://example.test/jarvis-core-${VERSION}.vsix`]);
        expect(mockExecuteCommand).toHaveBeenCalledWith(
            'workbench.extensions.installExtension', expect.anything());
    });

    it('AC-1: retired extensions are not updated, other matches are unaffected', async () => {
        installedIds = ['enthali.jarvis', 'enthali.jarvis-suite', 'enthali.jarvis-syspilot', 'enthali.jarvis-pim', 'enthali.jarvis-pim-outlook-com'];
        await checkForUpdates(context, true);
        expect(downloadedUrls).toEqual([
            `https://example.test/jarvis-pim-${VERSION}.vsix`,
            `https://example.test/jarvis-pim-outlook-com-${VERSION}.vsix`,
        ]);
    });

    it('AC-1..AC-4: updates all seven supported extensions without installing or removing the retired shim', async () => {
        const supported = ['core', 'pim', 'pim-outlook-com', 'recorder', 'mcp', 'flow', 'kanban'];
        installedIds = ['enthali.jarvis', ...supported.map(name => `enthali.jarvis-${name}`)];
        await checkForUpdates(context, true);

        expect(downloadedUrls).toEqual(supported.map(name => `https://example.test/jarvis-${name}-${VERSION}.vsix`));
        expect(mockExecuteCommand.mock.calls).toEqual(supported.map(name => [
            'workbench.extensions.installExtension',
            { fsPath: path.join(os.tmpdir(), `jarvis-${name}-${VERSION}.vsix`) },
        ]));
        expect(mockShowInformationMessage).toHaveBeenCalledWith(
            `Jarvis has been updated. Reload to activate v${VERSION}.`, 'Reload Now',
        );
    });

    it('AC-1: with only retired extensions installed nothing is downloaded or uninstalled; the release page opens', async () => {
        installedIds = ['enthali.jarvis', 'enthali.jarvis-suite', 'enthali.jarvis-syspilot'];
        await checkForUpdates(context, true);
        expect(downloadedUrls).toEqual([]);
        expect(mockExecuteCommand).not.toHaveBeenCalledWith(
            expect.stringMatching(/install|uninstall/i), expect.anything());
        expect(mockShowErrorMessage).toHaveBeenCalled();
        expect(mockOpenExternal).toHaveBeenCalled();
    });
});
