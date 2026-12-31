import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ThemeIcon } from 'vscode';
import { ResourceStore } from '../../packages/core/src/engine/resources/resourceStore';
import { ResourceTreeProvider, type ResourceTreeNode } from '../../packages/core/src/apps/session/resourceTreeProvider';

describe('DES_RES_VIEW: Resources sidebar tree', () => {
    it('renders empty, free, held, holder and ordered waiter nodes', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-res-tree-'));
        try {
            const store = new ResourceStore({
                statePath: path.join(root, '.jarvis', 'resources.yaml'),
                logsDir: path.join(root, '.jarvis', 'resourcelogs'),
                now: () => new Date('2026-12-05T22:00:00.000Z'),
            });
            const provider = new ResourceTreeProvider(store);
            expect(provider.getTreeItem(provider.getChildren()[0]).label).toBe('No resources declared');

            store.create('Admin', 'z-free', 'Free resource');
            store.create('Admin', 'a-held', 'Held resource');
            store.acquire('Developer', 'a-held', 'implementation');
            store.acquire('Quality', 'a-held', 'review');
            store.acquire('Tester', 'a-held', 'validation');

            const roots = provider.getChildren().filter(node => node.kind === 'resource');
            expect(roots.map(node => node.kind === 'resource' && node.name)).toEqual(['a-held', 'z-free']);
            const held = roots[0] as Extract<ResourceTreeNode, { kind: 'resource' }>;
            expect(provider.getTreeItem(held).description).toBe('Developer (2 waiting)');
            expect(provider.getTreeItem(held).contextValue).toBe('jarvisResourceHeld');
            expect((provider.getTreeItem(held).iconPath as ThemeIcon).id).toBe('lock');
            const free = roots[1] as Extract<ResourceTreeNode, { kind: 'resource' }>;
            expect(provider.getTreeItem(free).description).toBe('free');

            const children = provider.getChildren(held);
            expect(children.map(node => provider.getTreeItem(node).label)).toEqual([
                'Holder: Developer', '#1 Quality', '#2 Tester',
            ]);
            expect(children[0].kind).toBe('holder');
            expect(children[1]).toMatchObject({ kind: 'waiter', position: 1 });
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('contributes the Resources view and User actions with specified visibility', () => {
        const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../packages/core/package.json'), 'utf8'));
        expect(manifest.activationEvents).toContain('onView:jarvisResources');
        expect(manifest.contributes.views['jarvis-explorer']).toContainEqual({
            id: 'jarvisResources',
            name: 'Resources',
            when: 'config.jarvis.resources.enabled == true',
        });
        expect(manifest.contributes.menus.commandPalette).toEqual(expect.arrayContaining([
            { command: 'jarvis.forceReleaseResource', when: 'false' },
            { command: 'jarvis.removeResourceWaiter', when: 'false' },
        ]));
        expect(manifest.contributes.menus['view/item/context']).toEqual(expect.arrayContaining([
            { command: 'jarvis.forceReleaseResource', when: 'viewItem == jarvisResourceHeld', group: 'inline@1' },
            { command: 'jarvis.removeResourceWaiter', when: 'viewItem == jarvisResourceWaiter', group: 'inline@1' },
        ]));
        const extension = fs.readFileSync(path.resolve(__dirname, '../../packages/core/src/extension.ts'), 'utf8');
        expect(extension).toMatch(/registerCommand\(\s*'jarvis\.forceReleaseResource'/);
        expect(extension).toContain("resourceStore!.forceRelease");
        expect(extension).toMatch(/registerCommand\(\s*'jarvis\.removeResourceWaiter'/);
        expect(extension).toContain("resourceStore!.removeFromQueue");
        expect(extension).toContain("const resourcesEnabled = cfg.get<boolean>('resources.enabled', true)");
        expect(extension).toMatch(/\.\.\.\(resourceStore \? createResourceTools/);
        expect(extension).toContain("key === 'resources' && !resourcesEnabled");
        expect(extension).toContain('resourceStoreCleanup?.removeResourceCatalog');
        expect(extension).toMatch(/const resourceStore = resourcesEnabled \? new ResourceStore/);
        expect(extension).toMatch(/const resourcesView = resourceProvider\s+\? vscode\.window\.createTreeView/);
        expect(extension).toMatch(/const forceReleaseResourceCommand = resourcesEnabled \? vscode\.commands\.registerCommand/);
        expect(extension).toMatch(/const removeResourceWaiterCommand = resourcesEnabled \? vscode\.commands\.registerCommand/);
        expect(extension).toContain('resourceProvider && resourcesPath');
        const staticRules = fs.readFileSync(
            path.resolve(__dirname, '../../packages/core/assets/instructions/jarvis-actor.resources.instructions.md'),
            'utf8',
        );
        expect(staticRules).toContain('applyTo: "**"');
        expect(staticRules).toContain('never poll');
        expect(staticRules).toContain('direct Resource wake-up in the chat');
        expect(staticRules).toContain('call `jarvis_listResources` once');
        expect(staticRules).toContain('not the current holder, ignore the message');
        expect(staticRules).toContain('no longer need it for any work, release it immediately');
        expect(staticRules).toContain('ask the User to clarify before using or releasing');
        expect(staticRules).toContain('jarvis_releaseResource');
        expect(staticRules).toContain('request members one by one and stop as soon as one is acquired');
        expect(staticRules).toContain('if a member returns `queued`, keep trying the remaining unrequested members before going idle');
        expect(staticRules).toContain('Go idle only when none remain and every requested member is `queued`');
        expect(staticRules).toContain('retain one held member and call `jarvis_releaseResource` on every other requested member');
        expect(staticRules).toContain('leftover queues and extra holds');
    });

    it('contributes the Resources setting as default-on between Reminders and Gitignore', () => {
        const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../packages/core/package.json'), 'utf8'));
        const groups = manifest.contributes.configuration.map((group: { title: string }) => group.title);
        expect(groups).toEqual(['Actors', 'Messages', 'Prompt Templates', 'Heartbeat', 'Reminders', 'Resources', 'Gitignore', 'Updates']);
        const resources = manifest.contributes.configuration.find((group: { title: string }) => group.title === 'Resources');
        expect(resources.properties['jarvis.resources.enabled']).toMatchObject({ type: 'boolean', default: true });
    });
});
