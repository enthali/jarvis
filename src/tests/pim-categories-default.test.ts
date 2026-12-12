/**
 * SPEC_PIM_CATVIEW: PIM exposes provider-agnostic Categories view state and no Outlook settings.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const pimDir = path.resolve(__dirname, '..', '..', 'packages', 'pim');
const outlookDir = path.resolve(__dirname, '..', '..', 'packages', 'pim-outlook-com');
const manifest = JSON.parse(fs.readFileSync(path.join(pimDir, 'package.json'), 'utf-8'));
const outlookManifest = JSON.parse(fs.readFileSync(path.join(outlookDir, 'package.json'), 'utf-8'));
const extensionSrc = fs.readFileSync(path.join(pimDir, 'src', 'extension.ts'), 'utf-8');

describe('SPEC_PIM_CATVIEW: Categories integration is provider-driven', () => {
    it('the Outlook COM provider owns jarvis.outlook.categories.enabled as a default-false boolean', () => {
        const groups = outlookManifest.contributes.configuration;
        expect(groups.map((group: { title: string }) => group.title)).toEqual(['Connection', 'Features']);
        const connection = groups.find((c: { title: string }) => c.title === 'Connection');
        expect(connection.properties['jarvis.outlook.enabled']).toMatchObject({
            type: 'boolean',
            default: false,
            description: expect.stringMatching(/Actor mail indicators/),
        });
        const group = groups.find((c: { title: string }) => c.title === 'Features');
        const setting = group.properties['jarvis.outlook.categories.enabled'];
        expect(setting.type).toBe('boolean');
        expect(setting.default).toBe(false);
    });

    it('PIM contributes no Outlook or legacy PIM settings group', () => {
        expect((manifest.contributes.configuration ?? []).some((c: { title: string }) => c.title === 'PIM')).toBe(false);
        expect(JSON.stringify(manifest.contributes)).not.toContain('jarvis.pim.showCategories');
        expect(JSON.stringify(manifest.contributes)).not.toContain('jarvis.outlook');
    });

    it('the view when clause is driven by provider registration', () => {
        const views = Object.values(manifest.contributes.views).flat() as { id: string; when?: string }[];
        const view = views.find(v => v.id === 'jarvisCategories');
        expect(view?.when).toBe('jarvis.pim.hasCategoryProviders');
    });

    it('PIM exposes provider registration instead of constructing Outlook providers', () => {
        expect(extensionSrc).toContain('registerCategoryProvider');
        expect(extensionSrc).not.toContain('OutlookCategoryProvider');
    });

    it('the category tool error is provider-agnostic', () => {
        expect(extensionSrc).toContain('No category providers registered. Install and enable a Jarvis PIM provider extension.');
    });
});
