// Verifies: REQ_OLK_SCOPEMODE, REQ_OLK_SCOPESYNC, SPEC_OLK_SCOPEMODE, SPEC_OLK_SCOPESYNC
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import {
    assertCategorySafeScope, CATEGORY_PREFIX, OutlookScopeSync, resolveScopeMode, SCOPE_HELPERS,
    type ScopeMode,
} from '../../packages/pim-outlook-com/src/OutlookScopeSync';
import { getScopeStatus, READ_SCRIPT, READ_SCRIPT_CATEGORIES } from '../../packages/pim-outlook-com/src/OutlookActorMail';
import { OutlookMailFacet, SCOPE_SYNC_STEP_SCRIPT } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import type { ComWorker } from '../../packages/pim-outlook-com/src/ComRunner';

const root = path.resolve(__dirname, '../..');

function fakeWorker(handler: (script: string, input: unknown, opts?: unknown) => Promise<string>): ComWorker {
    return { request: vi.fn(handler), dispose: vi.fn() } as unknown as ComWorker;
}

describe('SPEC_OLK_SCOPEMODE: mode resolution, validation, and manifest', () => {
    it('resolves defaults, single switches, both on, and falls back to folders when both are off', () => {
        const warn = vi.fn();
        expect(resolveScopeMode({}, warn)).toEqual({ folders: true, categories: false });
        expect(resolveScopeMode({ useFolders: false, useCategories: true }, warn)).toEqual({ folders: false, categories: true });
        expect(resolveScopeMode({ useFolders: true, useCategories: true }, warn)).toEqual({ folders: true, categories: true });
        expect(warn).not.toHaveBeenCalled();

        expect(resolveScopeMode({ useFolders: false, useCategories: false }, warn)).toEqual({ folders: true, categories: false });
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('rejects comma and semicolon in scope names in categories mode', () => {
        expect(() => assertCategorySafeScope('Actor,Name')).toThrow(/unsupported|comma|semicolon/i);
        expect(() => assertCategorySafeScope('Actor;Name')).toThrow(/unsupported|comma|semicolon/i);
        expect(() => assertCategorySafeScope('Actor%Name_1')).not.toThrow();
        expect(CATEGORY_PREFIX).toBe('* ');
        expect(SCOPE_HELPERS).toContain("$CAT_PREFIX = '* '");
        expect(SCOPE_HELPERS).not.toContain('Jarvis: ');
    });

    it('declares jarvis.outlook.scope.useFolders (true) and useCategories (false) in the Features group', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim-outlook-com/package.json'), 'utf8'));
        const groups = pkg.contributes.configuration as { title: string; properties: Record<string, { type: string; default: boolean }> }[];
        const features = groups.find(g => g.title === 'Features')!;
        expect(features.properties['jarvis.outlook.scope.useFolders']).toMatchObject({ type: 'boolean', default: true });
        expect(features.properties['jarvis.outlook.scope.useCategories']).toMatchObject({ type: 'boolean', default: false });
    });

    it('contains no delete, send, or Categories.Remove call in OutlookScopeSync.ts', () => {
        const source = fs.readFileSync(path.join(root, 'packages/pim-outlook-com/src/OutlookScopeSync.ts'), 'utf8');
        expect(source).not.toMatch(/\.Delete\(|\.Send\(|Categories\.Remove/i);
    });

    it('uses READ_SCRIPT without Categories in folders-only mode and READ_SCRIPT_CATEGORIES in categories mode', async () => {
        const seenNames: string[][] = [];
        const worker = fakeWorker(async () => JSON.stringify([{ account: 'S1', name: 'Dev', unread: 2, flagged: false, checked: true }]));
        const reqMock = worker.request as ReturnType<typeof vi.fn>;

        await getScopeStatus(['Dev'], { background: true }, worker, () => ({ folders: true, categories: false }), n => seenNames.push(n));
        expect(reqMock.mock.calls[0][0]).toBe(READ_SCRIPT);
        expect(reqMock.mock.calls[0][0]).not.toContain('Categories');
        expect(reqMock.mock.calls[0][1]).toEqual({ names: ['Dev'] });

        await getScopeStatus(['Dev'], { background: true }, worker, () => ({ folders: false, categories: true }), n => seenNames.push(n));
        expect(reqMock.mock.calls[1][0]).toBe(READ_SCRIPT_CATEGORIES);
        expect(reqMock.mock.calls[1][1]).toEqual({ names: ['Dev'], useFolders: false, useCategories: true });
        expect(seenNames).toEqual([['Dev'], ['Dev']]);
    });

    it('forwards mode flags from OutlookMailFacet and refuses comma/semicolon when categories are on', async () => {
        const worker = fakeWorker(async () => JSON.stringify({ account: 'S1', scope: 'Dev', exists: true, created: false }));
        const reqMock = worker.request as ReturnType<typeof vi.fn>;
        let mode: ScopeMode = { folders: true, categories: true };
        const facet = new OutlookMailFacet({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }, worker, () => mode);

        await expect(facet.ensureScope('Bad,Name')).rejects.toMatchObject({ code: 'unsupported' });
        await expect(facet.assignScope({ provider: 'outlook', account: 'a', id: 'e:1' }, 'Bad;Name')).rejects.toMatchObject({ code: 'unsupported' });
        expect(reqMock).not.toHaveBeenCalled();

        await facet.ensureScope('Dev', { dryRun: true });
        expect(reqMock.mock.calls[0][1]).toMatchObject({ scope: 'Dev', dryRun: true, useFolders: true, useCategories: true });

        mode = { folders: true, categories: false };
        await facet.ensureScope('Bad,Name', { dryRun: true });
        expect(reqMock.mock.calls[1][1]).toMatchObject({ scope: 'Bad,Name', useFolders: true, useCategories: false });

        mode = { folders: false, categories: true };
        const itemWorker = fakeWorker(async () => JSON.stringify({
            account: 'S1', accountName: 'A', id: 'e:1', subject: 's', received: '2026-01-01T00:00:00Z',
            unread: false, flag: 'none', dueDate: null, status: 'ok', preview: '', body: '', from: null, to: [], cc: [],
        }));
        const itemFacet = new OutlookMailFacet({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }, itemWorker, () => mode);
        const itemRef = { provider: 'outlook', account: 'a', id: 'e:1' };
        await itemFacet.getMessage(itemRef);
        await itemFacet.setRead(itemRef, true);
        await itemFacet.setFlag(itemRef, { state: 'clear' });
        const itemCalls = (itemWorker.request as ReturnType<typeof vi.fn>).mock.calls;
        for (const call of itemCalls) {
            expect(call[1]).toMatchObject({ useFolders: false, useCategories: true });
        }
    });
});

describe('SPEC_OLK_SCOPESYNC: chunked background sync scheduler', () => {
    it('stays idle when categories are off, disabled, or names are empty', async () => {
        const worker = fakeWorker(async () => '{}');
        let mode: ScopeMode = { folders: true, categories: false };
        let enabled = true;
        const sync = new OutlookScopeSync({
            getScopeMode: () => mode, isEnabled: () => enabled, stepScript: 's',
            log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() }, worker, pauseBetweenChunksMs: 0,
        });
        sync.setNames(['Dev']);
        expect(await sync.tick()).toBe(false);
        mode = { folders: true, categories: true };
        enabled = false;
        expect(await sync.tick()).toBe(false);
        enabled = true;
        sync.setNames([]);
        expect(await sync.tick()).toBe(false);
        expect(worker.request).not.toHaveBeenCalled();
    });

    it('runs three chunks (10, 10, 5), accumulates failed skip list, logs Info, and skips next tick before interval', async () => {
        const steps = [
            { changed: 10, labelled: 10, moved: 0, skipped: 0, failed: ['e:bad'], more: true },
            { changed: 10, labelled: 8, moved: 2, skipped: 1, failed: ['e:bad'], more: true },
            { changed: 5, labelled: 5, moved: 0, skipped: 0, failed: [], more: false },
        ];
        const info = vi.fn();
        const warn = vi.fn();
        let time = 1000;
        const worker = fakeWorker(async () => JSON.stringify(steps.shift()));
        const sync = new OutlookScopeSync({
            getScopeMode: () => ({ folders: true, categories: true }),
            isEnabled: () => true,
            stepScript: SCOPE_SYNC_STEP_SCRIPT,
            log: { info, warn, error: vi.fn() },
            worker,
            now: () => time,
            pauseBetweenChunksMs: 0,
            passIntervalMs: 600_000,
        });
        sync.setNames(['Dev']);

        expect(await sync.tick()).toBe(true);
        expect(worker.request).toHaveBeenCalledTimes(3);
        expect((worker.request as ReturnType<typeof vi.fn>).mock.calls[1][1]).toMatchObject({ skip: ['e:bad'] });
        expect((worker.request as ReturnType<typeof vi.fn>).mock.calls[0][2]).toEqual({ background: true });
        expect(info).toHaveBeenCalledWith(expect.stringMatching(/labelled=23.*moved=2.*skipped=1.*failed=1/));
        expect(warn).not.toHaveBeenCalled();

        time += 10_000;
        expect(await sync.tick()).toBe(false);
        expect(worker.request).toHaveBeenCalledTimes(3);
    });

    it('stops after the running step when marked dirty and starts a new pass with updated settings', async () => {
        let mode: ScopeMode = { folders: true, categories: true };
        const info = vi.fn();
        let call = 0;
        let syncRef: OutlookScopeSync | undefined;
        const worker = fakeWorker(async () => {
            call++;
            if (call === 1) {
                mode = { folders: false, categories: true };
                syncRef?.markDirty();
                return JSON.stringify({ changed: 10, labelled: 10, moved: 0, skipped: 0, failed: [], more: true });
            }
            return JSON.stringify({ changed: 0, labelled: 0, moved: 0, skipped: 0, failed: [], more: false });
        });
        syncRef = new OutlookScopeSync({
            getScopeMode: () => mode, isEnabled: () => true, stepScript: 's',
            log: { info, warn: vi.fn(), error: vi.fn() }, worker, pauseBetweenChunksMs: 0,
        });
        syncRef.setNames(['Dev']);

        expect(await syncRef.tick()).toBe(true);
        expect(worker.request).toHaveBeenCalledTimes(1);
        expect(info).not.toHaveBeenCalled();
        expect(syncRef.isDirty()).toBe(true);

        expect(await syncRef.tick()).toBe(true);
        expect((worker.request as ReturnType<typeof vi.fn>).mock.calls[1][1]).toMatchObject({ folders: false });
        expect(info).toHaveBeenCalledTimes(1);
    });

    it('logs one warning on failure without setting lastPassAt so the next tick retries', async () => {
        const warn = vi.fn();
        const worker = fakeWorker(async () => { throw new Error('timeout'); });
        const sync = new OutlookScopeSync({
            getScopeMode: () => ({ folders: true, categories: true }),
            isEnabled: () => true, stepScript: 's',
            log: { info: vi.fn(), warn, error: vi.fn() }, worker, pauseBetweenChunksMs: 0,
        });
        sync.setNames(['Dev']);

        expect(await sync.tick()).toBe(true);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(sync.getLastPassAt()).toBe(0);
    });

    it.skipIf(process.platform !== 'win32')('parses SCOPE_SYNC_STEP_SCRIPT and READ_SCRIPT_CATEGORIES cleanly with PowerShell', () => {
        const scripts = { sync: SCOPE_SYNC_STEP_SCRIPT, readCat: READ_SCRIPT_CATEGORIES };
        for (const [name, script] of Object.entries(scripts)) {
            const out = execFileSync('powershell.exe', [
                '-NoProfile', '-NonInteractive', '-Command',
                '$s = [Console]::In.ReadToEnd(); $t = $null; $e = $null; $null = [System.Management.Automation.Language.Parser]::ParseInput($s, [ref]$t, [ref]$e); if ($e.Count -gt 0) { $e | ForEach-Object { Write-Error $_.Message }; exit 1 }',
            ], { input: script, encoding: 'utf8' });
            expect(out, name).toBe('');
        }
    });
});
