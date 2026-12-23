// Verifies: SPEC_PIM_DEFAULTACTOR AC-1..5, SPEC_PIM_SYNCFINDINGS AC-1..5, SPEC_OLK_SCOPESYNC AC-8..9
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { ensureDefaultActor, validateDefaultActorName } from '../../packages/pim/src/DefaultActor';
import { deliverSyncFindings, formatSyncFindingsMessage } from '../../packages/pim/src/SyncFindings';
import type { SyncFinding } from '../../packages/pim/src/api';
import { OutlookScopeSync, type ScopeMode } from '../../packages/pim-outlook-com/src/OutlookScopeSync';
import { SCOPE_AUDIT_STEP_SCRIPT } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import type { ComWorker } from '../../packages/pim-outlook-com/src/ComRunner';

const root = path.resolve(__dirname, '../..');
const seedDir = path.join(root, 'packages/pim/resources/default-actor');
const tempDirs: string[] = [];

function makeTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-k144-'));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
});

describe('SPEC_PIM_DEFAULTACTOR', () => {
    it('AC-1 & AC-2: creates actor.yaml, verbatim context.md, and routing-rules.md once and leaves existing files untouched', () => {
        const ws = makeTempDir();
        const log = { warn: vi.fn(), info: vi.fn() };
        const deps = {
            getDefaultActorSetting: () => 'Jarvis',
            getActorsFolderSetting: () => '.jarvis/actors',
            resolveWorkspaceRoot: () => ws,
            listActors: () => [],
            seedDir,
            log,
        };

        const first = ensureDefaultActor(deps);
        expect(first).toEqual({ status: 'created', name: 'Jarvis', createdFiles: ['actor.yaml', 'context.md', 'memory/routing-rules.md'] });

        const actorDir = path.join(ws, '.jarvis', 'actors', 'Jarvis');
        const ctxPath = path.join(actorDir, 'context.md');
        const rulesPath = path.join(actorDir, 'memory', 'routing-rules.md');
        expect(fs.readFileSync(ctxPath, 'utf8')).toBe(fs.readFileSync(path.join(seedDir, 'context.md'), 'utf8'));
        const rules = fs.readFileSync(rulesPath, 'utf8');
        expect(rules).toContain('## General');
        expect(rules).toContain('## Special Rules');
        expect(rules).toContain('## Misrouted Mail');

        const mtime = fs.statSync(ctxPath).mtimeMs;
        const second = ensureDefaultActor(deps);
        expect(second).toEqual({ status: 'exists', name: 'Jarvis' });
        expect(fs.statSync(ctxPath).mtimeMs).toBe(mtime);
    });

    it('AC-3: handles changed valid name, empty disabled setting, and invalid names with warning', () => {
        const ws = makeTempDir();
        const log = { warn: vi.fn(), info: vi.fn() };

        expect(ensureDefaultActor({
            getDefaultActorSetting: () => '  ',
            getActorsFolderSetting: () => '.jarvis/actors',
            resolveWorkspaceRoot: () => ws,
            listActors: () => [],
            seedDir,
            log,
        })).toEqual({ status: 'disabled' });
        expect(ensureDefaultActor({
            getDefaultActorSetting: () => '',
            getActorsFolderSetting: () => '.jarvis/actors',
            resolveWorkspaceRoot: () => ws,
            listActors: () => [],
            seedDir,
            log,
        })).toEqual({ status: 'disabled' });
        expect(fs.existsSync(path.join(ws, '.jarvis', 'actors'))).toBe(false);

        for (const bad of ['a/b', '@Jarvis', 'skills', 'CON', '..', 'a:b']) {
            expect(validateDefaultActorName(bad), bad).toBeDefined();
        }
        expect(ensureDefaultActor({
            getDefaultActorSetting: () => 'a/b',
            getActorsFolderSetting: () => '.jarvis/actors',
            resolveWorkspaceRoot: () => ws,
            listActors: () => [],
            seedDir,
            log,
        }).status).toBe('invalid');
        expect(log.warn).toHaveBeenCalledTimes(1);

        expect(ensureDefaultActor({
            getDefaultActorSetting: () => 'MailTriage',
            getActorsFolderSetting: () => '.jarvis/actors',
            resolveWorkspaceRoot: () => ws,
            listActors: () => [],
            seedDir,
            log,
        }).status).toBe('created');
        expect(fs.existsSync(path.join(ws, '.jarvis', 'actors', 'MailTriage', 'actor.yaml'))).toBe(true);
    });

    it('AC-4: never overwrites a pre-existing context.md when actor.yaml is missing', () => {
        const ws = makeTempDir();
        const actorDir = path.join(ws, '.jarvis', 'actors', 'Jarvis');
        fs.mkdirSync(actorDir, { recursive: true });
        fs.writeFileSync(path.join(actorDir, 'context.md'), 'CUSTOM CONTENT', 'utf8');

        const res = ensureDefaultActor({
            getDefaultActorSetting: () => 'Jarvis',
            getActorsFolderSetting: () => '.jarvis/actors',
            resolveWorkspaceRoot: () => ws,
            listActors: () => [],
            seedDir,
            log: { warn: vi.fn(), info: vi.fn() },
        });
        expect(res.status).toBe('created');
        expect(fs.readFileSync(path.join(actorDir, 'context.md'), 'utf8')).toBe('CUSTOM CONTENT');
        expect(fs.existsSync(path.join(actorDir, 'actor.yaml'))).toBe(true);
    });

    it('AC-5: seed files and PIM modules contain no "Outlook" string', () => {
        for (const rel of [
            'packages/pim/src/DefaultActor.ts',
            'packages/pim/src/SyncFindings.ts',
            'packages/pim/resources/default-actor/context.md',
            'packages/pim/resources/default-actor/memory/routing-rules.md',
        ]) {
            expect(fs.readFileSync(path.join(root, rel), 'utf8'), rel).not.toMatch(/outlook/i);
        }
    });

    it('defaults jarvis.pim.defaultActor to empty string with Jarvis and Inbox examples (K174)', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim/package.json'), 'utf8')) as {
            contributes: { configuration: { properties: Record<string, { default?: string; description?: string }> }[] };
        };
        const prop = pkg.contributes.configuration[0].properties['jarvis.pim.defaultActor'];
        expect(prop.default).toBe('');
        expect(prop.description).toContain('Jarvis');
        expect(prop.description).toContain('Inbox');
        const ext = fs.readFileSync(path.join(root, 'packages/pim/src/extension.ts'), 'utf8');
        expect(ext).toContain(".get<string>(DEFAULT_ACTOR_SETTING, '')");
        expect(ext).not.toContain('DEFAULT_ACTOR_NAME');
    });
});

describe('SPEC_PIM_SYNCFINDINGS', () => {
    const sample = (n: number): SyncFinding[] => Array.from({ length: n }, (_, i) => (
        i % 2 === 0
            ? { kind: 'conflict' as const, ref: { provider: 'p', account: 'a', id: `e:${i}` }, candidateScopes: ['A', 'B'] }
            : { kind: 'orphan' as const, ref: { provider: 'p', account: 'a', id: `e:${i}` }, orphanedScope: 'Zed' }
    ));

    it('AC-1 & AC-5: delivers metadata-only findings with data disclaimer and no delete imperative', () => {
        const sendMessage = vi.fn();
        const ok = deliverSyncFindings({ provider: 'p', findings: sample(3) }, {
            isRegisteredProvider: id => id === 'p',
            getDefaultActorSetting: () => 'Jarvis',
            listActors: () => [{ name: 'Jarvis' }],
            sendMessage,
            log: { warn: vi.fn(), info: vi.fn() },
        });
        expect(ok).toBe(true);
        expect(sendMessage).toHaveBeenCalledTimes(1);
        const [dest, sender, text] = sendMessage.mock.calls[0] as [string, string, string];
        expect(dest).toBe('Jarvis');
        expect(sender).toBe('PIM');
        expect(text).toContain('data');
        expect(text).toContain('with the User');
        expect(text).not.toMatch(/\bdelete\b/i);
        expect(text.split('\n').filter(l => l.startsWith('- ')).length).toBe(3);
    });

    it('AC-2: caps message at 50 lines and reports omitted count', () => {
        const text = formatSyncFindingsMessage('p', sample(80));
        expect(text.split('\n').filter(l => l.startsWith('- ')).length).toBe(50);
        expect(text).toContain('omitted: 30');
    });

    it('AC-3 & AC-4: rejects invalid reports and skips cleanly when default Actor is missing', () => {
        const sendMessage = vi.fn();
        const log = { warn: vi.fn(), info: vi.fn() };
        const deps = {
            isRegisteredProvider: (id: string) => id === 'p',
            getDefaultActorSetting: () => 'Jarvis',
            listActors: () => [{ name: 'Jarvis' }],
            sendMessage,
            log,
        };
        expect(deliverSyncFindings({ provider: 'unknown', findings: sample(1) }, deps)).toBe(false);
        expect(deliverSyncFindings({ provider: 'p', findings: 'bad' }, deps)).toBe(false);
        expect(deliverSyncFindings({
            provider: 'p',
            findings: [{ kind: 'conflict', ref: { provider: 'p', account: 'a', id: 'e:1' }, candidateScopes: ['OnlyOne'] }],
        }, deps)).toBe(false);
        expect(deliverSyncFindings({ provider: 'p', findings: sample(1) }, { ...deps, listActors: () => [] })).toBe(false);
        expect(deliverSyncFindings({ provider: 'p', findings: sample(1) }, { ...deps, getDefaultActorSetting: () => '' })).toBe(false);
        expect(sendMessage).not.toHaveBeenCalled();
    });
});

describe('SPEC_OLK_SCOPESYNC AC-8..AC-9: read-only audit and fingerprint dedup', () => {
    it('AC-8: reports findings once per completed pass, skips unchanged repeats, and reports again when changed', async () => {
        const reports: unknown[] = [];
        let auditResponse = {
            findings: [
                { account: 'S1', entryId: 'e1', kind: 'conflict', scopes: ['A', 'B'] },
                { account: 'S1', entryId: 'e2', kind: 'orphan', scopes: ['Zed'] },
            ],
            seen: ['e1', 'e2'],
            more: false,
        };
        const worker = {
            request: vi.fn(async (script: string) => {
                if (script === 'audit') { return JSON.stringify(auditResponse); }
                return JSON.stringify({ changed: 0, labelled: 0, moved: 0, skipped: 0, failed: [], more: false });
            }),
            dispose: vi.fn(),
        } as unknown as ComWorker;
        const mode: ScopeMode = { folders: true, categories: true };
        const sync = new OutlookScopeSync({
            getScopeMode: () => mode,
            isEnabled: () => true,
            stepScript: 'step',
            auditScript: 'audit',
            reportSyncFindings: r => reports.push(r),
            log: { info: vi.fn(), warn: vi.fn() },
            worker,
            pauseBetweenChunksMs: 0,
            passIntervalMs: 0,
        });
        sync.setNames(['A', 'B']);

        await sync.tick();
        expect(reports).toHaveLength(1);
        await sync.tick();
        expect(reports).toHaveLength(1); // unchanged fingerprint

        auditResponse = {
            findings: [{ account: 'S1', entryId: 'e1', kind: 'conflict', scopes: ['A', 'B'] }],
            seen: ['e1'],
            more: false,
        };
        await sync.tick();
        expect(reports).toHaveLength(2);
    });

    it('AC-9: does not report on dirty/failed pass, and SCOPE_AUDIT_STEP_SCRIPT is strictly read-only metadata', async () => {
        const reports: unknown[] = [];
        const worker = {
            request: vi.fn(async () => { throw new Error('timeout'); }),
            dispose: vi.fn(),
        } as unknown as ComWorker;
        const sync = new OutlookScopeSync({
            getScopeMode: () => ({ folders: true, categories: true }),
            isEnabled: () => true,
            stepScript: 'step',
            auditScript: 'audit',
            reportSyncFindings: r => reports.push(r),
            log: { info: vi.fn(), warn: vi.fn() },
            worker,
            pauseBetweenChunksMs: 0,
        });
        sync.setNames(['A']);
        await sync.tick();
        expect(reports).toHaveLength(0);

        const body = SCOPE_AUDIT_STEP_SCRIPT.slice(SCOPE_AUDIT_STEP_SCRIPT.indexOf('$clock ='));
        expect(body).not.toMatch(/\.Subject|\.Sender|\.Body|\.Delete\(|\.Send\(|\.Move\(|Categories\.Remove/i);
    });

    it.skipIf(process.platform !== 'win32')('parses SCOPE_AUDIT_STEP_SCRIPT cleanly with PowerShell', () => {
        const out = execFileSync('powershell.exe', [
            '-NoProfile', '-NonInteractive', '-Command',
            '$s = [Console]::In.ReadToEnd(); $t = $null; $e = $null; $null = [System.Management.Automation.Language.Parser]::ParseInput($s, [ref]$t, [ref]$e); if ($e.Count -gt 0) { $e | ForEach-Object { Write-Error $_.Message }; exit 1 }',
        ], { input: SCOPE_AUDIT_STEP_SCRIPT, encoding: 'utf8' });
        expect(out).toBe('');
    });
});
