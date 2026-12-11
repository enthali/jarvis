// heartbeat-and-reminder-cleanup CR (K53, K54, K28, K29), written from the specification.
// REQ_AUT_JOBREG AC-5, SPEC_ENG_API AC-11, REQ_CFG_FIXEDPATHS, REQ_MSG_REMINDERS_TOOLS AC-4/5,
// REQ_MSG_REMINDERS_VIEW AC-2, REQ_MSG_REMINDERS_DELIVER AC-7.
import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
const pkg = JSON.parse(read('packages/core/package.json'));
const tool = (name: string) => pkg.contributes.languageModelTools.find((t: { name: string }) => t.name === name);

function rstFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { return ['changes', '_build', 'node_modules'].includes(e.name) ? [] : rstFiles(full); }
        return e.name.endsWith('.rst') ? [full] : [];
    });
}
const specs = rstFiles(path.join(root, 'docs')).map(f => ({ rel: path.relative(root, f), text: fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') }));
const needBlock = (id: string): string => {
    const hit = specs.map(s => s.text).find(t => new RegExp(`:id: ${id}\\b`).test(t)) ?? '';
    const start = hit.search(new RegExp(`:id: ${id}\\b`));
    const rest = hit.slice(start);
    const next = rest.search(/\n\.\. (req|spec|story)::/);
    return next < 0 ? rest : rest.slice(0, next);
};

describe('K54: jarvis.heartbeatConfigFile is no longer a live setting', () => {
    it('no manifest declares it', () => {
        expect(Object.keys(pkg.contributes.configuration.properties ?? {})).not.toContain('jarvis.heartbeatConfigFile');
    });

    it('outside retirement notes no specification, guide or README names it, or the retired Needs', () => {
        const ids = /REQ_CFG_HEARTBEATPATH|SPEC_MSG_DUALREGISTRATION/;
        expect(specs.filter(s => ids.test(s.text)).map(s => s.rel)).toEqual([]);
        for (const rel of ['README.md', 'packages/core/README.md', 'docs/user guides/core.md']) {
            expect(read(rel), rel).not.toMatch(/heartbeatConfigFile/);
        }
        const live = specs.flatMap(s => s.text.split('\n').filter(l => /heartbeatConfigFile/.test(l) && !/replaced by fixed path/.test(l)).map(() => s.rel));
        expect(live).toEqual([]);
    });

    it('US_CFG_HEARTBEAT states no config-file-path outcome', () => {
        expect(needBlock('US_CFG_HEARTBEAT')).not.toMatch(/config(uration)? file|heartbeatConfigFile/i);
    });
});

describe('K28: reminder tools go through the shared registry', () => {
    it('no spec or source names registerDualTool', () => {
        expect(specs.filter(s => /registerDualTool/.test(s.text)).map(s => s.rel)).toEqual([]);
        const sources = ['packages/core/src/extension.ts', 'packages/pim/src/extension.ts'];
        for (const rel of sources) { expect(read(rel), rel).not.toMatch(/registerDualTool/); }
    });

    it('REQ_MSG_REMINDERS_TOOLS AC-4/5: three tools declared in the manifest and registered once via engine.registerTool', () => {
        const src = read('packages/core/src/extension.ts');
        for (const name of ['jarvis_setReminder', 'jarvis_listReminders', 'jarvis_cancelReminder']) {
            expect(tool(name), name).toBeDefined();
            expect(tool(name).inputSchema, name).toBeDefined();
            expect(src.split(`engine.registerTool('${name}'`).length - 1, name).toBe(1);
        }
    });

    it('REQ_MSG_REMINDERS_VIEW AC-2: the Reminders view is gated on messages.enabled and reminders.enabled', () => {
        const view = pkg.contributes.views[Object.keys(pkg.contributes.views)[0]].find((v: { id: string }) => v.id === 'jarvisReminders');
        expect(view.when).toMatch(/jarvis\.messages\.enabled/);
        expect(view.when).toMatch(/jarvis\.reminders\.enabled/);
        expect(view.when).not.toMatch(/messagesFile/);
    });

    it('the four automation display visibility settings are default-on and view-only', () => {
        const configuration = Array.isArray(pkg.contributes.configuration)
            ? pkg.contributes.configuration.flatMap((section: { properties: Record<string, unknown> }) =>
                Object.entries(section.properties)
            )
            : Object.entries(pkg.contributes.configuration.properties);
        const properties = Object.fromEntries(configuration);
        for (const name of [
            'jarvis.reminders.showInView',
            'jarvis.reminders.showInActorTree',
            'jarvis.heartbeat.showInView',
            'jarvis.heartbeat.showInActorTree',
        ]) {
            expect(properties[name]).toMatchObject({ type: 'boolean', default: true });
            expect((properties[name] as { description: string }).description).toMatch(/display only/i);
        }
        const views = pkg.contributes.views[Object.keys(pkg.contributes.views)[0]];
        expect(views.find((view: { id: string }) => view.id === 'jarvisReminders').when)
            .toContain('config.jarvis.reminders.showInView == true');
        expect(views.find((view: { id: string }) => view.id === 'jarvisHeartbeat').when)
            .toContain('config.jarvis.heartbeat.showInView == true');
    });
});

describe('AHP reminder delivery wording', () => {
    it('specifies Agent Host delivery, completion cleanup and no local poll', () => {
        const need = needBlock('REQ_MSG_REMINDERS_DELIVER');
        expect(need).toMatch(/Agent Host directly/);
        expect(need).toMatch(/AhpAutomationsPort\.onCompleted/);
        expect(need).toMatch(/SHALL NOT scan or pop/);
    });

    describe('message activity capture settings', () => {
        it('declares all four live settings with privacy-preserving defaults', () => {
            const sections = Array.isArray(pkg.contributes.configuration)
                ? pkg.contributes.configuration
                : [pkg.contributes.configuration];
            const properties = Object.assign({}, ...sections.map((section: { properties: object }) => section.properties));
            expect(properties['jarvis.messages.logReminders']).toMatchObject({ type: 'boolean', default: true });
            expect(properties['jarvis.messages.logHeartbeats']).toMatchObject({ type: 'boolean', default: true });
            expect(properties['jarvis.messages.logUserPrompts']).toMatchObject({ type: 'boolean', default: true });
            expect(properties['jarvis.messages.logUserPromptContent']).toMatchObject({ type: 'boolean', default: false });
        });
    });

    it('the legacy delivery module is retired', () => {
        expect(() => read('packages/core/src/apps/session/reminderDelivery.ts')).toThrow();
    });
});
