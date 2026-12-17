import { describe, it, expect } from 'vitest';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

const NAME = 'Jarvis PIM Outlook COM';
const OLD_NAME = /Jarvis PIM\s*[-\u2010-\u2015\u2212]+\s*Outlook COM/;
const HISTORICAL = [/^docs\/releasenotes\.md$/, /^docs\/releases\//, /^docs\/changes\//];

describe('REQ_OLK_ENABLE AC-4: display name without dash', () => {
    const manifest = JSON.parse(read('packages/pim-outlook-com/package.json'));

    it('manifest displayName is the new name; identifiers and settings keys are unchanged', () => {
        expect(manifest.displayName).toBe(NAME);
        expect(manifest.name).toBe('jarvis-pim-outlook-com');
        expect(`${manifest.publisher}.${manifest.name}`).toBe('enthali.jarvis-pim-outlook-com');
        const keys = manifest.contributes.configuration.flatMap((c: { properties: object }) => Object.keys(c.properties));
        expect(keys).toContain('jarvis.outlook.enabled');
        expect(keys.every((k: string) => k.startsWith('jarvis.outlook.'))).toBe(true);
    });

    it('the output channel takes its name from the display-name constant, with no second literal', () => {
        const ext = read('packages/pim-outlook-com/src/extension.ts');
        expect(ext).toMatch(/createOutputChannel\(\s*DISPLAY_NAME\b/);
        expect(ext).not.toMatch(/createOutputChannel\(\s*['"`]/);
        expect(read('packages/pim-outlook-com/src/OutlookProvider.ts')).toContain(`DISPLAY_NAME = '${NAME}'`);
    });

    it('no tracked active file keeps the old dashed name', () => {
        const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
            .split('\n').filter(f => f && !HISTORICAL.some(h => h.test(f)));
        const textual = files.filter(f => /\.(md|rst|ts|json|yaml|yml|txt|ps1|py)$/i.test(f) && fs.existsSync(path.join(root, f)));
        const hits = textual.filter(f => OLD_NAME.test(read(f)));
        expect(hits).toEqual([]);
    }, 60000);

    it('every user-facing document that names the extension uses the new name', () => {
        for (const f of ['README.md', 'packages/pim-outlook-com/README.md', 'docs/user guides/pim.md']) {
            expect(read(f), f).toContain(NAME);
        }
    });

    it('the settings group requirement names the same entry', () => {
        expect(read('docs/requirements/req_cfg.rst')).toContain(`under "${NAME}"`);
        expect(read('docs/requirements/req_olk.rst')).toContain('SHALL be ``' + NAME + '``');
    });
});
