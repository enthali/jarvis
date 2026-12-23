/**
 * Offline tests of the idempotent Marketplace publish (REQ_REL_MKTPUBLISH AC-8..AC-11, SPEC_REL_MKTPUBLISH AC-8..AC-11).
 * `vsce` is replaced by injected `show` and `publish` functions, so nothing is published and no network is used.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
// @ts-expect-error plain ESM script without declarations
import { versionFromVsix, parseShowOutput, publishIdempotent, resolvePackage, parseArgs, main } from '../../scripts/marketplace-publish.mjs';
// @ts-expect-error plain ESM script without declarations
import { compareDraft, expectedAssets } from '../../scripts/release-notes-publication.mjs';

function harness(opts: { listed?: (string[] | undefined)[]; results: boolean[] }) {
    const calls: string[] = [];
    const listed = [...(opts.listed ?? [])];
    const results = [...opts.results];
    return {
        calls,
        run: () => publishIdempotent({
            extension: 'enthali.jarvis-core',
            version: '1.2.3',
            show: async () => { calls.push('show'); return listed.length > 0 ? listed.shift() : []; },
            publish: async () => { calls.push('publish'); return results.shift() ?? false; },
            sleep: async ms => { calls.push(`sleep:${ms}`); },
        }),
    };
}

describe('SPEC_REL_MKTPUBLISH AC-9: skip a version that is already listed', () => {
    it('skips and calls no publish', async () => {
        const h = harness({ listed: [['1.2.4', '1.2.3']], results: [] });
        await expect(h.run()).resolves.toBe('skipped');
        expect(h.calls).toEqual(['show']);
    });

    it('reads the version from the VSIX file name, including multi-part names', () => {
        expect(versionFromVsix('packages/core/jarvis-core-0.45.1.vsix')).toBe('0.45.1');
        expect(versionFromVsix('packages/pim-outlook-com/jarvis-pim-outlook-com-1.0.0.vsix')).toBe('1.0.0');
        expect(() => versionFromVsix('packages/core/other.vsix')).toThrow(/Cannot read a version/);
    });

    it('lists versions from vsce show output with warning lines in front, and treats unreadable output as unknown', () => {
        expect(parseShowOutput('WARNING: truncated\n{"versions":[{"version":"1.0.0"},{"version":"0.9.0"}]}')).toEqual(['1.0.0', '0.9.0']);
        expect(parseShowOutput('not json')).toBeUndefined();
        expect(parseShowOutput('{"versions":"x"}')).toBeUndefined();
    });
});

describe('SPEC_REL_MKTPUBLISH AC-10: publish when not listed or unknown', () => {
    it('publishes when the version is not listed', async () => {
        const h = harness({ listed: [['1.2.2']], results: [true] });
        await expect(h.run()).resolves.toBe('published');
        expect(h.calls).toEqual(['show', 'publish']);
    });

    it('publishes when the lookup fails (unknown)', async () => {
        const h = harness({ listed: [undefined], results: [true] });
        await expect(h.run()).resolves.toBe('published');
        expect(h.calls).toEqual(['show', 'publish']);
    });

    it.each([[true, ['--pre-release']], [false, []]])('passes --oidc, --packagePath and the channel flag (pre-release: %s) to vsce on every attempt', async (preRelease, flag) => {
        const calls: string[][] = [];
        const vsce = (args: string[]) => {
            calls.push(args);
            return { status: args[0] === 'show' ? 0 : 1, stdout: '{"versions":[]}' };
        };

        await expect(main(['--extension', 'enthali.jarvis-core', '--package-path', 'x/jarvis-core-1.0.0.vsix', ...flag], vsce, async () => undefined))
            .rejects.toThrow(/failed after 3 attempts/);

        const publishes = calls.filter(c => c[0] === 'publish');
        expect(publishes).toHaveLength(3);
        for (const args of publishes) {
            expect(args).toEqual(['publish', '--oidc', '--packagePath', 'x/jarvis-core-1.0.0.vsix', '--no-dependencies', ...flag]);
        }
        expect(preRelease).toBe(flag.length > 0);
    });
});

describe('SPEC_REL_MKTPUBLISH AC-11: retry transient failures', () => {
    it('after a failed publish, pauses 15 s, checks again and retries; the second attempt succeeds', async () => {
        const h = harness({ listed: [[], []], results: [false, true] });
        await expect(h.run()).resolves.toBe('published');
        expect(h.calls).toEqual(['show', 'publish', 'sleep:15000', 'show', 'publish']);
    });

    it('treats a version that is listed after a failed attempt as published, without publishing again', async () => {
        const h = harness({ listed: [[], ['1.2.3']], results: [false] });
        await expect(h.run()).resolves.toBe('listed-after-failure');
        expect(h.calls).toEqual(['show', 'publish', 'sleep:15000', 'show']);
    });

    it('fails after three attempts with pauses of 15 s and 45 s', async () => {
        const h = harness({ results: [false, false, false] });
        await expect(h.run()).rejects.toThrow(/failed after 3 attempts/);
        expect(h.calls.filter(c => c === 'publish')).toHaveLength(3);
        expect(h.calls.filter(c => c.startsWith('sleep'))).toEqual(['sleep:15000', 'sleep:45000']);
    });
});

describe('command line', () => {
    it('accepts --pre-release without a value (an empty $CHANNEL_FLAG passes none)', () => {
        expect(parseArgs(['--extension', 'e', '--package-path', 'p'])).toMatchObject({ preRelease: false, extension: 'e' });
        expect(parseArgs(['--extension', 'e', '--package-path', 'p', '--pre-release']).preRelease).toBe(true);
        expect(() => parseArgs(['--extension', 'e'])).toThrow(/Missing --package-path/);
        expect(() => parseArgs(['--oops'])).toThrow(/Unexpected argument/);
    });

    it('resolves a glob to exactly one file', () => {
        const list = () => ['jarvis-core-1.0.0.vsix', 'notes.txt'];
        expect(resolvePackage(path.join('packages', 'core', 'jarvis-core-*.vsix'), list)).toBe(path.join('packages', 'core', 'jarvis-core-1.0.0.vsix'));
        expect(() => resolvePackage('p/jarvis-x-*.vsix', () => [])).toThrow(/exactly one/);
        expect(() => resolvePackage('p/jarvis-core-*.vsix', () => ['jarvis-core-1.0.0.vsix', 'jarvis-core-1.0.1.vsix'])).toThrow(/found 2/);
    });

    it('main skips an already-listed version, proceeds on show failure, and stops retrying once listed after a failed publish', async () => {
        const skippedCalls: string[][] = [];
        await expect(main(
            ['--extension', 'enthali.jarvis-core', '--package-path', 'x/jarvis-core-1.2.3.vsix'],
            (args: string[]) => { skippedCalls.push(args); return { status: 0, stdout: '{"versions":[{"version":"1.2.3"}]}' }; },
            async () => undefined,
        )).resolves.toBeUndefined();
        expect(skippedCalls.filter(c => c[0] === 'publish')).toHaveLength(0);

        const showFailCalls: string[][] = [];
        await expect(main(
            ['--extension', 'enthali.jarvis-core', '--package-path', 'x/jarvis-core-1.2.3.vsix', '--pre-release'],
            (args: string[]) => { showFailCalls.push(args); return { status: args[0] === 'show' ? 1 : 0, stdout: '' }; },
            async () => undefined,
        )).resolves.toBeUndefined();
        expect(showFailCalls.filter(c => c[0] === 'publish')).toHaveLength(1);

        const retryCalls: string[][] = [];
        let shows = 0;
        await expect(main(
            ['--extension', 'enthali.jarvis-core', '--package-path', 'x/jarvis-core-1.2.3.vsix'],
            (args: string[]) => {
                retryCalls.push(args);
                if (args[0] === 'show') {
                    shows++;
                    return { status: 0, stdout: shows === 1 ? '{"versions":[]}' : '{"versions":[{"version":"1.2.3"}]}' };
                }
                return { status: 1, stdout: '' };
            },
            async () => undefined,
        )).resolves.toBeUndefined();
        expect(retryCalls.filter(c => c[0] === 'show')).toHaveLength(2);
        expect(retryCalls.filter(c => c[0] === 'publish')).toHaveLength(1);
    });
});

describe('K175 F3: non-publishing same-tag recovery rehearsal', () => {
    interface WorkflowStep { id?: string; name?: string; if?: string; run?: string; uses?: string }
    const wfPath = path.resolve(__dirname, '../../.github/workflows/release.yml');
    const wf = yaml.load(fs.readFileSync(wfPath, 'utf8')) as { jobs: { release: { steps: WorkflowStep[] } } };
    const steps = wf.jobs.release.steps;
    const findIdx = steps.findIndex(s => s.id === 'find_release');
    const createIdx = steps.findIndex(s => s.id === 'create_release');
    const verifyIdx = steps.findIndex(s => s.id === 'verify_release');
    const publishIdx = steps.findIndex(s => s.id === 'publish_release');
    const marketSteps = steps.filter(s => (s.run ?? '').includes('marketplace-publish.mjs'));

    function evalCondition(
        expr: string | undefined,
        ctx: { cancelled: boolean; failed: boolean; steps: Record<string, { conclusion: string; outputs: Record<string, string> }> },
    ): boolean {
        if (!expr) { return !ctx.failed && !ctx.cancelled; }
        const body = expr.replace(/^\$\{\{\s*/, '').replace(/\s*\}\}$/, '');
        const hasStatusFn = /\b(success|failure|always|cancelled)\(\)/.test(body);
        const js = body
            .replace(/!cancelled\(\)/g, String(!ctx.cancelled))
            .replace(/steps\.(\w+)\.outputs\.(\w+)/g, (_m, id, out) => JSON.stringify(ctx.steps[id]?.outputs[out] ?? ''))
            .replace(/steps\.(\w+)\.conclusion/g, (_m, id) => JSON.stringify(ctx.steps[id]?.conclusion ?? ''));
        const allowedByStatus = hasStatusFn ? true : (!ctx.failed && !ctx.cancelled);
        return allowedByStatus && Boolean(new Function(`return (${js});`)());
    }

    async function rehearseJob(opts: {
        tag: string;
        channelFlag: string[];
        findResult: { status: 'found'; id: string } | { status: 'not-found' } | { status: 'error' };
        release: { name: string; body: string; prerelease: boolean; assets: { name: string; state: string; size: number }[] };
        publishReleaseOk: boolean;
        marketplaceListed: Set<string>;
        marketplaceFailOnce?: Set<string>;
    }) {
        const ctx: { cancelled: boolean; failed: boolean; steps: Record<string, { conclusion: string; outputs: Record<string, string> }> } = {
            cancelled: false,
            failed: false,
            steps: {},
        };
        const executed: string[] = [];
        const publishedToMarketplace: { ext: string; args: string[] }[] = [];
        const skippedOnMarketplace: string[] = [];
        let assetsReplaced = false;

        // find_release
        if (evalCondition(steps[findIdx].if, ctx)) {
            executed.push('find_release');
            if (opts.findResult.status === 'found') {
                ctx.steps.find_release = { conclusion: 'success', outputs: { published: 'true', id: opts.findResult.id } };
            } else if (opts.findResult.status === 'not-found') {
                ctx.steps.find_release = { conclusion: 'success', outputs: { published: 'false' } };
            } else {
                ctx.steps.find_release = { conclusion: 'failure', outputs: {} };
                ctx.failed = true;
            }
        }
        // create_release
        if (evalCondition(steps[createIdx].if, ctx)) {
            executed.push('create_release');
            if (opts.findResult.status === 'found') { assetsReplaced = true; }
            ctx.steps.create_release = { conclusion: 'success', outputs: { id: '9001' } };
        } else {
            ctx.steps.create_release = { conclusion: 'skipped', outputs: {} };
        }
        // verify_release
        if (evalCondition(steps[verifyIdx].if, ctx)) {
            executed.push('verify_release');
            const diffs = compareDraft(opts.release, { tag: opts.tag, body: 'Notes', assets: expectedAssets(opts.tag) });
            const ok = diffs.length === 0;
            ctx.steps.verify_release = { conclusion: ok ? 'success' : 'failure', outputs: {} };
            if (!ok) { ctx.failed = true; }
        } else {
            ctx.steps.verify_release = { conclusion: 'skipped', outputs: {} };
        }
        // publish_release
        if (evalCondition(steps[publishIdx].if, ctx)) {
            executed.push('publish_release');
            ctx.steps.publish_release = { conclusion: opts.publishReleaseOk ? 'success' : 'failure', outputs: {} };
            if (!opts.publishReleaseOk) { ctx.failed = true; }
        } else {
            ctx.steps.publish_release = { conclusion: 'skipped', outputs: {} };
        }
        // 7 Marketplace steps
        const version = opts.tag.replace(/^v/, '').replace(/-pre$/, '');
        for (const step of marketSteps) {
            const match = /--extension\s+(\S+)\s+--package-path\s+(\S+)/.exec(step.run ?? '')!;
            const ext = match[1];
            const pkgPath = match[2].replace('*', version);
            if (!evalCondition(step.if, ctx)) { continue; }
            executed.push(ext);
            const vsce = (args: string[]) => {
                if (args[0] === 'show') {
                    return { status: 0, stdout: JSON.stringify({ versions: opts.marketplaceListed.has(ext) ? [{ version }] : [] }) };
                }
                if (opts.marketplaceFailOnce?.has(ext)) {
                    return { status: 1, stdout: '' };
                }
                publishedToMarketplace.push({ ext, args });
                opts.marketplaceListed.add(ext);
                return { status: 0, stdout: '' };
            };
            const wasListed = opts.marketplaceListed.has(ext);
            try {
                await main(['--extension', ext, '--package-path', pkgPath, ...opts.channelFlag], vsce, async () => undefined);
                if (wasListed) { skippedOnMarketplace.push(ext); }
            } catch {
                ctx.failed = true;
            }
        }
        return { ctx, executed, publishedToMarketplace, skippedOnMarketplace, assetsReplaced };
    }

    it('first run publishes missing extensions past a failure; same-tag rerun skips public Release creation and publishes only the missing extension with the original --pre-release channel', async () => {
        const tag = 'v0.45.2-pre';
        const release = {
            name: tag,
            body: 'Notes',
            prerelease: true,
            assets: expectedAssets(tag).map((name: string) => ({ name, state: 'uploaded', size: 1024 })),
        };
        const marketplaceListed = new Set<string>();

        const first = await rehearseJob({
            tag,
            channelFlag: ['--pre-release'],
            findResult: { status: 'not-found' },
            release,
            publishReleaseOk: true,
            marketplaceListed,
            marketplaceFailOnce: new Set(['enthali.jarvis-pim']),
        });
        expect(first.ctx.failed).toBe(true);
        expect(first.executed).toContain('create_release');
        expect(first.executed).toContain('publish_release');
        expect(first.publishedToMarketplace).toHaveLength(6);
        expect(first.publishedToMarketplace.every(p => p.args.includes('--pre-release'))).toBe(true);
        expect(marketplaceListed.has('enthali.jarvis-pim')).toBe(false);

        const rerun = await rehearseJob({
            tag,
            channelFlag: ['--pre-release'],
            findResult: { status: 'found', id: '4242' },
            release,
            publishReleaseOk: true,
            marketplaceListed,
        });
        expect(rerun.ctx.failed).toBe(false);
        expect(rerun.assetsReplaced).toBe(false);
        expect(rerun.executed).not.toContain('create_release');
        expect(rerun.executed).not.toContain('publish_release');
        expect(rerun.executed).toContain('verify_release');
        expect(rerun.skippedOnMarketplace).toHaveLength(6);
        expect(rerun.publishedToMarketplace.map(p => p.ext)).toEqual(['enthali.jarvis-pim']);
        expect(rerun.publishedToMarketplace[0].args).toContain('--pre-release');
    });

    it('blocks all Marketplace steps on rerun if existing Release misses an asset, on publish_release failure, or on find_release error', async () => {
        const tag = 'v0.45.2';
        const goodAssets = expectedAssets(tag).map((name: string) => ({ name, state: 'uploaded', size: 1024 }));

        const missingAsset = await rehearseJob({
            tag,
            channelFlag: [],
            findResult: { status: 'found', id: '4242' },
            release: { name: tag, body: 'Notes', prerelease: false, assets: goodAssets.slice(1) },
            publishReleaseOk: true,
            marketplaceListed: new Set(),
        });
        expect(missingAsset.ctx.failed).toBe(true);
        expect(missingAsset.executed).not.toContain('create_release');
        expect(missingAsset.publishedToMarketplace).toHaveLength(0);

        const incompleteAsset = await rehearseJob({
            tag,
            channelFlag: [],
            findResult: { status: 'found', id: '4242' },
            release: { name: tag, body: 'Notes', prerelease: false, assets: [{ name: goodAssets[0].name, state: 'starter', size: 0 }, ...goodAssets.slice(1)] },
            publishReleaseOk: true,
            marketplaceListed: new Set(),
        });
        expect(incompleteAsset.ctx.failed).toBe(true);
        expect(incompleteAsset.executed).not.toContain('create_release');
        expect(incompleteAsset.publishedToMarketplace).toHaveLength(0);

        const publishFailed = await rehearseJob({
            tag,
            channelFlag: [],
            findResult: { status: 'not-found' },
            release: { name: tag, body: 'Notes', prerelease: false, assets: goodAssets },
            publishReleaseOk: false,
            marketplaceListed: new Set(),
        });
        expect(publishFailed.ctx.failed).toBe(true);
        expect(publishFailed.publishedToMarketplace).toHaveLength(0);

        const findError = await rehearseJob({
            tag,
            channelFlag: [],
            findResult: { status: 'error' },
            release: { name: tag, body: 'Notes', prerelease: false, assets: goodAssets },
            publishReleaseOk: true,
            marketplaceListed: new Set(),
        });
        expect(findError.ctx.failed).toBe(true);
        expect(findError.executed).toEqual(['find_release']);
        expect(findError.publishedToMarketplace).toHaveLength(0);
    });
});
