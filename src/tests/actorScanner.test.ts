import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ActorScanner } from '../../packages/core/src/engine/actors/actorScanner';

const roots: string[] = [];

afterEach(() => {
    for (const root of roots.splice(0)) {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

describe('REQ_ACTOR_SCHEMA AC-9: ActorEntry carries no agent field', () => {
    it('a legacy agent key in actor.yaml has no effect on the entry', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-actors-'));
        roots.push(root);
        writeActor(root, 'Legacy Folder', 'name: Legacy Actor\nsummary: Has a legacy key\nagent: syspilot.cm\n');
        const scanner = new ActorScanner(() => root, () => {});

        await scanner.rescan();
        expect(scanner.actors[0]).not.toHaveProperty('agent');
        expect(scanner.actors[0]).toMatchObject({ name: 'Legacy Actor', summary: 'Has a legacy key' });
    });
});

describe('REQ_ACTOR_SCHEMA / REQ_ACTOR_TREE: ActorScanner', () => {
    it('skips the shared skills directory even when it contains Actor-shaped files', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-actors-'));
        roots.push(root);
        writeActor(root, 'SkIlLs/example', 'name: Hidden\n');
        writeActor(root, 'skills-extra/Actor', 'name: Visible\n');
        const scanner = new ActorScanner(() => root, () => {});

        await scanner.rescan();
        expect(scanner.actors.map(actor => actor.name)).toEqual(['Visible@skills-extra']);
        writeActor(root, 'SkIlLs', 'name: Hidden root\n');
        await scanner.rescan();
        expect(scanner.actors.map(actor => actor.name)).toEqual(['Visible@skills-extra']);
    });

    it('discovers only direct child actors and uses the absolute actor.yaml path as id', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-actors-'));
        roots.push(root);
        writeActor(root, 'Folder Name', 'name: YAML Name\nsummary: Direct\nagent: alpha\n');
        writeActor(root, 'Second Folder', 'name: YAML Name\nsummary: Duplicate name\nagent: beta\n');
        writeActor(root, 'archive/deeper/Nested Actor', 'name: Nested Actor\nsummary: Hidden\nagent: beta\n');
        const onDidChange = vi.fn();
        const scanner = new ActorScanner(() => root, onDidChange);

        await scanner.rescan();

        expect(scanner.actors).toHaveLength(2);
        expect(scanner.actors).toContainEqual(expect.objectContaining({
            id: path.join(root, 'Folder Name', 'actor.yaml'),
            name: 'YAML Name',
            folder: path.join(root, 'Folder Name'),
        }));
        expect(scanner.actors).toContainEqual(expect.objectContaining({
            id: path.join(root, 'Second Folder', 'actor.yaml'),
            name: 'YAML Name',
            folder: path.join(root, 'Second Folder'),
        }));
        expect(new Set(scanner.actors.map(actor => actor.id)).size).toBe(2);
        expect(scanner.actors.every(actor => path.isAbsolute(actor.id))).toBe(true);
        expect(onDidChange).toHaveBeenCalledOnce();
    });

    it('falls back to the folder name and returns an empty list for an unresolved root', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-actors-'));
        roots.push(root);
        writeActor(root, 'Fallback Actor', 'summary: Missing name\n');
        const scanner = new ActorScanner(() => root, () => {});

        await scanner.rescan();
        expect(scanner.actors[0]).toMatchObject({ name: 'Fallback Actor', summary: 'Missing name' });

        const unresolved = new ActorScanner(() => '', () => {});
        await unresolved.rescan();
        expect(unresolved.actors).toEqual([]);
    });
});

describe('REQ_ACTOR_WORKTREE AC-1/AC-9: the canonical name of a worktree Actor', () => {
    it('qualifies a bare or already qualified name and leaves a mismatched one unaddressable', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-actors-'));
        roots.push(root);
        writeActor(root, 'Lab/Bare', 'name: Bare\nsummary: s\n');
        writeActor(root, 'Lab/Qualified', 'name: Qualified@Lab\nsummary: s\n');
        writeActor(root, 'Lab/NoYaml', 'summary: s\n');
        writeActor(root, 'Lab/Other', 'name: Other@Elsewhere\nsummary: s\n');
        writeActor(root, 'Lab/Empty', 'name: "@Lab"\nsummary: s\n');
        writeActor(root, 'Root', 'name: Root\nsummary: s\n');
        const scanner = new ActorScanner(() => root, () => {});
        await scanner.rescan();
        const by = (folder: string) => scanner.actors.find(a => a.folder.endsWith(path.join('Lab', folder)));

        expect(by('Bare')).toMatchObject({ name: 'Bare@Lab', localName: 'Bare', address: 'Bare@Lab' });
        expect(by('Qualified')).toMatchObject({ name: 'Qualified@Lab', localName: 'Qualified', address: 'Qualified@Lab' });
        expect(by('NoYaml')).toMatchObject({ name: 'NoYaml@Lab', localName: 'NoYaml', address: 'NoYaml@Lab' });
        for (const bad of ['Other', 'Empty']) {
            expect(by(bad)?.address).toBeUndefined();
        }
        expect(by('Other')).toMatchObject({ name: 'Other@Elsewhere', localName: 'Other@Elsewhere' });
        expect(scanner.actors.find(a => a.name === 'Root')).toMatchObject({ localName: 'Root', address: 'Root' });
        expect(scanner.resolveAddress('Bare@Lab').status).toBe('found');
        expect(scanner.resolveAddress('Bare', 'Lab').status).toBe('found');
        expect(scanner.resolveAddress('Other', 'Lab').status).toBe('unknown');
    });
});

describe('REQ_CFG_SCANINTERVAL AC-2: the fallback timer', () => {
    it('scans on a tick only when no other scan ran since the previous tick', async () => {
        vi.useFakeTimers();
        const scanner = new ActorScanner(() => '', () => {});
        try {
            let scans = 0;
            scanner.onDidScan(() => { scans++; });
            const tick = () => vi.advanceTimersByTimeAsync(60_000);
            scanner.startTimer(1);

            await tick();
            await tick();
            expect(scans).toBe(2);

            await scanner.rescan();
            await tick();
            expect(scans).toBe(3);
            await tick();
            expect(scans).toBe(4);

            // An on-demand scan that joins a running timer scan still spares the next tick.
            vi.advanceTimersByTime(60_000);
            await scanner.rescan();
            await tick();
            expect(scans).toBe(5);
        } finally {
            scanner.dispose();
            vi.useRealTimers();
        }
    });
});

function writeActor(root: string, relativeFolder: string, content: string): void {
    const folder = path.join(root, relativeFolder);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'actor.yaml'), content);
}