/**
 * Requirement-level tests of the verified draft-then-publish GitHub Release (REQ_REL_RELEASEACTION AC-6..AC-8,
 * SPEC_REL_RELEASEACTION AC-1..AC-6, US_REL_RELEASE AC-5). The workflow commands are taken from release.yml and run
 * for real against the helper; GitHub is replaced by a stubbed `fetch`, so no release is created or published.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'js-yaml';
// @ts-expect-error plain ESM script without declarations
import { extractReleaseBody, verifyDraft, compareDraft, expectedAssets } from '../../scripts/release-notes-publication.mjs';

const root = path.resolve(__dirname, '../..');
const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
const SCRIPT = path.join(root, 'scripts', 'release-notes-publication.mjs');

interface Step { id?: string; name?: string; uses?: string; run?: string; env?: Record<string, string>; with?: Record<string, unknown>; if?: string; 'continue-on-error'?: unknown }
const rawWorkflow = read('.github/workflows/release.yml');
const wf = yaml.load(rawWorkflow) as { jobs: Record<string, { steps: Step[] }> };
const steps = wf.jobs.release.steps;
const indexOf = (pred: (s: Step) => boolean): number => steps.findIndex(pred);
const iExtract = indexOf(s => (s.run ?? '').includes('release-notes-publication.mjs extract'));
const iFind = indexOf(s => s.id === 'find_release');
const iCreate = indexOf(s => (s.uses ?? '').startsWith('softprops/action-gh-release'));
const iVerify = indexOf(s => (s.run ?? '').includes('release-notes-publication.mjs verify'));
const iPublish = indexOf(s => /gh api\b.*PATCH|PATCH.*gh api\b/.test(s.run ?? ''));
const marketplace = steps.map((s, i) => ({ s, i })).filter(({ s }) => (s.run ?? '').includes('marketplace-publish.mjs'));
const packaging = steps.map((s, i) => ({ s, i })).filter(({ s }) => /\bvsce package\b/.test(s.run ?? ''));

const tmps: string[] = [];
const tmp = (): string => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-sys-')); tmps.push(d); return d; };
afterEach(() => { for (const d of tmps.splice(0)) { fs.rmSync(d, { recursive: true, force: true }); } });

/** Splits a workflow `run` line the way a shell would for the simple quoting used there. */
function words(line: string): string[] {
    return [...line.matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]);
}
/** Expands `$VAR` and the release id expression of a workflow command line. */
function expand(line: string, env: Record<string, string>, id = '4242'): string {
    return line
        .replace(/\$\{\{\s*steps\.find_release\.outputs\.published == 'true' && steps\.find_release\.outputs\.id \|\| steps\.create_release\.outputs\.id\s*\}\}/g, id)
        .replace(/\$\{\{\s*steps\.create_release\.outputs\.id\s*\}\}/g, id)
        .replace(/\$([A-Z_]+)/g, (_m, name) => env[name] ?? '');
}
function run(args: string[], opts: { env?: NodeJS.ProcessEnv; nodeArgs?: string[]; cwd?: string } = {}) {
    const r = spawnSync(process.execPath, [...(opts.nodeArgs ?? []), SCRIPT, ...args], {
        cwd: opts.cwd ?? root, encoding: 'utf8', env: { ...process.env, GH_TOKEN: '', ...opts.env },
    });
    return { code: r.status, out: r.stdout, err: r.stderr };
}
/** Runs the command of a workflow step: everything after `node scripts/release-notes-publication.mjs`. */
function runStep(step: Step, env: Record<string, string>, opts: { env?: NodeJS.ProcessEnv; nodeArgs?: string[] } = {}) {
    const tokens = words(expand(step.run!, env));
    return run(tokens.slice(tokens.indexOf('scripts/release-notes-publication.mjs') + 1), opts);
}

const NOTES = [
    '# Release Notes', '',
    '## v2.0.0 - Stable Title', '', '*2026-11-29*', '', '### Changes', '', '- **a**: first', '', '---', '- kept rule above', '', '---', '',
    '## v1.5.0 (Pre-Release) - Preview', '', 'Preview body.', '', '---', '',
    '## v1.4.0 - Older', '', 'Old.', '',
].join('\n');

describe('REQ_REL_RELEASEACTION AC-6, SPEC_REL_RELEASEACTION AC-1/AC-2: extraction through the workflow command', () => {
    const extractStep = steps[iExtract];
    const envFor = (tag: string, dir: string) => ({ GITHUB_REF_NAME: tag, RUNNER_TEMP: dir });

    it('the real workflow command extracts the entry to the file the draft step reads', () => {
        const dir = tmp();
        const r = runStep(extractStep, envFor('v0.37.0', dir));
        expect(r).toMatchObject({ code: 0, err: '' });
        const bodyPath = String(steps[iCreate].with!.body_path).replace('${{ runner.temp }}', dir);
        const body = fs.readFileSync(bodyPath, 'utf8');
        expect(body.startsWith('## v0.37.0 - ')).toBe(true);
        expect(body).toBe(extractReleaseBody(read('docs/releasenotes.md'), 'v0.37.0') + '\n');
        expect(body).not.toMatch(/^## v0\.36/m);
    });

    it('the real workflow command extracts the pre-release entry for a -pre tag', () => {
        const dir = tmp();
        expect(runStep(extractStep, envFor('v0.35.1-pre', dir)).code).toBe(0);
        expect(fs.readFileSync(path.join(dir, 'release-body.md'), 'utf8')).toMatch(/^## v0\.35\.1 \(Pre-Release\) - /);
    });

    it.each([
        ['missing', 'v9.9.9'],
        ['wrong channel (stable tag, pre entry)', 'v0.35.1'],
        ['wrong channel (pre tag, stable entry)', 'v0.37.0-pre'],
        ['invalid tag', 'v0.37'],
        ['not a release tag', 'release-0.37.0'],
    ])('stops the job and writes no body file: %s', (_name, tag) => {
        const dir = tmp();
        const r = runStep(extractStep, envFor(tag, dir));
        expect(r.code).toBe(1);
        expect(r.err).toMatch(/^release-notes-publication: .+\n$/);
        expect(r.out).toBe('');
        expect(fs.existsSync(path.join(dir, 'release-body.md'))).toBe(false);
    });

    it('stops for an empty and for an ambiguous entry of a notes file', () => {
        const dir = tmp();
        const notes = path.join(dir, 'notes.md');
        const out = path.join(dir, 'body.md');
        fs.writeFileSync(notes, '## v1.0.0 - T\n\n---\n\n## v0.9.0 - U\n\ntext\n');
        let r = run(['extract', '--tag', 'v1.0.0', '--notes', notes, '--out', out]);
        expect([r.code, r.err]).toEqual([1, expect.stringMatching(/empty/)]);
        fs.writeFileSync(notes, '## v1.0.0 - T\n\nx\n\n## v1.0.0 (Pre-Release) - T\n\ny\n');
        for (const tag of ['v1.0.0', 'v1.0.0-pre']) {
            r = run(['extract', '--tag', tag, '--notes', notes, '--out', out]);
            expect([r.code, r.err]).toEqual([1, expect.stringMatching(/ambiguous/)]);
        }
        expect(fs.existsSync(out)).toBe(false);
    });

    it('fails on a missing notes file and on missing or malformed arguments, never writing', () => {
        const dir = tmp();
        const out = path.join(dir, 'body.md');
        expect(run(['extract', '--tag', 'v1.0.0', '--notes', path.join(dir, 'none.md'), '--out', out]).code).toBe(1);
        expect(run(['extract', '--tag', 'v1.0.0', '--out', out]).err).toMatch(/Missing --notes/);
        expect(run(['extract', '--tag']).err).toMatch(/Unexpected argument/);
        expect(run(['extract', 'tag', 'v1.0.0']).err).toMatch(/Unexpected argument/);
        expect(run(['publish']).err).toMatch(/Usage/);
        expect(run([]).err).toMatch(/Usage/);
        expect(fs.existsSync(out)).toBe(false);
    });
});

describe('extraction boundaries (SPEC_REL_RELEASEACTION section selection)', () => {
    it('keeps the subsections and inner rules, drops only the final separator and outer blank lines', () => {
        expect(extractReleaseBody(NOTES, 'v2.0.0')).toBe('## v2.0.0 - Stable Title\n\n*2026-11-29*\n\n### Changes\n\n- **a**: first\n\n---\n- kept rule above');
    });

    it('ends the section at the next level-2 heading even without a separator, and at the end of the file', () => {
        expect(extractReleaseBody('## v1.0.0 - A\n\nx\n## v0.9.0 - B\n\ny\n', 'v1.0.0')).toBe('## v1.0.0 - A\n\nx');
        expect(extractReleaseBody('## v1.0.0 - A\n\nlast', 'v1.0.0')).toBe('## v1.0.0 - A\n\nlast');
    });

    it('accepts a heading without subtitle, a pre-release heading without subtitle, and tabs after the hashes', () => {
        expect(extractReleaseBody('## v1.0.0\n\nx\n', 'v1.0.0')).toBe('## v1.0.0\n\nx');
        expect(extractReleaseBody('## v1.0.0 (Pre-Release)\n\nx\n', 'v1.0.0-pre')).toBe('## v1.0.0 (Pre-Release)\n\nx');
        expect(extractReleaseBody('##\tv1.0.0 - A\n\nx\n', 'v1.0.0')).toBe('##\tv1.0.0 - A\n\nx');
    });

    it('does not match other versions, other spellings, deeper headings or the dot as a wildcard', () => {
        for (const heading of ['## v1.0.01 - A', '## v1.0.0.1 - A', '## v1.0.0-rc1 - A', '### v1.0.0 - A', '## V1.0.0 - A', '## v1x0x0 - A', '#  v1.0.0 - A']) {
            expect(() => extractReleaseBody(`${heading}\n\nx\n`, 'v1.0.0'), heading).toThrow(/missing/);
        }
    });

    it('treats the same version in both channels as ambiguous, whichever tag is asked for', () => {
        const both = '## v3.0.0 (Pre-Release) - P\n\np\n\n## v3.0.0 - S\n\ns\n';
        expect(() => extractReleaseBody(both, 'v3.0.0')).toThrow(/ambiguous/);
        expect(() => extractReleaseBody(both, 'v3.0.0-pre')).toThrow(/ambiguous/);
    });

    it('takes a stable tag for a (Pre-Release) heading and a pre tag for a plain heading as wrong channel', () => {
        expect(() => extractReleaseBody(NOTES, 'v1.5.0')).toThrow(/wrong channel/);
        expect(() => extractReleaseBody(NOTES, 'v2.0.0-pre')).toThrow(/wrong channel/);
        expect(() => extractReleaseBody('## v1.0.0 (pre-release) - A\n\nx\n', 'v1.0.0-pre')).toThrow();
    });

    it('reads (Pre-Release) after the version as the pre-release channel, whatever follows it', () => {
        const notes = '## v1.0.0 (Pre-Release) \u2014 A\n\nx\n';
        expect(extractReleaseBody(notes, 'v1.0.0-pre')).toBe('## v1.0.0 (Pre-Release) \u2014 A\n\nx');
        expect(() => extractReleaseBody(notes, 'v1.0.0')).toThrow(/wrong channel/);
    });

    it('ignores line-ending style and trailing spaces on blank lines', () => {
        expect(extractReleaseBody('## v1.0.0 - A\r\n\r\nx\r\n   \r\n---\r\n', 'v1.0.0')).toBe('## v1.0.0 - A\n\nx');
        expect(extractReleaseBody('## v1.0.0 - A\r\rx\r', 'v1.0.0')).toBe('## v1.0.0 - A\n\nx');
    });
});

describe('REQ_REL_RELEASEACTION AC-6 on the committed notes: every entry the file holds', () => {
    const notes = read('docs/releasenotes.md');
    const headings = [...notes.matchAll(/^##\s+v(\d+\.\d+\.\d+)(\s+\(Pre-Release\))?(?=\s|$).*$/gm)];

    it('extracts each entry for its own channel tag, starting with its own heading line', () => {
        expect(headings.length).toBeGreaterThan(20);
        for (const m of headings) {
            const tag = `v${m[1]}${m[2] ? '-pre' : ''}`;
            const body = extractReleaseBody(notes, tag);
            expect(body.startsWith(m[0].trim()), tag).toBe(true);
            expect(body, tag).not.toMatch(/^## /m.source === '' ? /$^/ : /\n## /);
            expect(body.endsWith('---'), tag).toBe(false);
        }
    });

    it('holds no version twice, so no committed entry is ambiguous', () => {
        const versions = headings.map(m => m[1]);
        expect(new Set(versions).size).toBe(versions.length);
    });

    it('rejects the other channel for each committed entry', () => {
        for (const m of headings.slice(0, 8)) {
            const other = `v${m[1]}${m[2] ? '' : '-pre'}`;
            expect(() => extractReleaseBody(notes, other), other).toThrow(/wrong channel/);
        }
    });
});

describe('REQ_REL_RELEASEACTION AC-7, SPEC_REL_RELEASEACTION AC-4: draft verification', () => {
    const body = '## v1.0.0 - T\n\nBody.';
    const good = { name: 'v1.0.0', body, prerelease: false };
    const fetchOf = (data: unknown, status = 200) => async () => ({ ok: status === 200, status, json: async () => data });
    const verify = (data: unknown, extra: object = {}) => verifyDraft({ tag: 'v1.0.0', body, repo: 'o/r', releaseId: '7', token: 't', fetchImpl: fetchOf(data), ...extra });

    it.each([
        ['title', { name: 'v1.0.0 ' }, /name:/],
        ['title case', { name: 'V1.0.0' }, /name:/],
        ['body text', { body: body.replace('Body.', 'Body') }, /body:/],
        ['body extra line', { body: body + '\n\nGenerated: What\'s Changed' }, /body:/],
        ['body inner whitespace', { body: body.replace('\n\n', '\n \n') }, /body:/],
        ['stable tag, pre-release flag set', { prerelease: true }, /prerelease:/],
        ['missing body', { body: null }, /body:/],
        ['missing flag', { prerelease: undefined }, /prerelease:/],
    ])('refuses a draft with a different %s and names the field', async (_n, change, field) => {
        await expect(verify({ ...good, ...change })).rejects.toThrow(field);
    });

    it('refuses a pre-release tag whose draft is not marked pre-release, and accepts the marked one', async () => {
        const pre = { tag: 'v1.0.0-pre', body, repo: 'o/r', releaseId: '7', token: 't' };
        await expect(verifyDraft({ ...pre, fetchImpl: fetchOf({ name: 'v1.0.0-pre', body, prerelease: false }) })).rejects.toThrow(/prerelease: expected true/);
        await expect(verifyDraft({ ...pre, fetchImpl: fetchOf({ name: 'v1.0.0-pre', body, prerelease: true }) })).resolves.toBeUndefined();
        await expect(verifyDraft({ ...pre, fetchImpl: fetchOf({ name: 'v1.0.0', body, prerelease: true }) })).rejects.toThrow(/name:/);
    });

    it('accepts a draft that differs only in line endings and outer whitespace', async () => {
        await expect(verify({ ...good, body: `\r\n${body.replace(/\n/g, '\r\n')}\r\n\r\n` })).resolves.toBeUndefined();
    });

    it('reads the draft by id with the token, never through the tag endpoint, and fails on every transport error', async () => {
        const seen: { url: string; headers: Record<string, string> }[] = [];
        const fetchImpl = async (url: string, init: { headers: Record<string, string> }) => { seen.push({ url, headers: init.headers }); return { ok: true, status: 200, json: async () => good }; };
        await verify(good, { fetchImpl });
        expect(seen).toHaveLength(1);
        expect(seen[0].url).toBe('https://api.github.com/repos/o/r/releases/7');
        expect(seen[0].url).not.toMatch(/\/tags\//);
        expect(seen[0].headers.Authorization).toBe('Bearer t');
        await expect(verify(good, { fetchImpl: fetchOf({}, 404) })).rejects.toThrow(/HTTP 404/);
        await expect(verify(good, { fetchImpl: fetchOf({}, 401) })).rejects.toThrow(/HTTP 401/);
        await expect(verify(good, { fetchImpl: async () => { throw new Error('socket hang up'); } })).rejects.toThrow(/socket hang up/);
        await expect(verify(good, { fetchImpl: async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad json'); } }) })).rejects.toThrow(/bad json/);
    });

    it('refuses input that could redirect the request', async () => {
        for (const repo of ['o/r/../x', 'o', 'o/r?x=1', 'o r/x']) {
            await expect(verify(good, { repo }), repo).rejects.toThrow(/Invalid repository/);
        }
        for (const releaseId of ['7/assets', '7?x', '', '-1', '1.5', undefined]) {
            await expect(verify(good, { releaseId }), String(releaseId)).rejects.toThrow(/Invalid release id/);
        }
    });

    it('lists every differing field of one release at once', () => {
        expect(compareDraft({ name: 'x', body: 'y', prerelease: true }, { tag: 'v1.0.0', body })).toHaveLength(3);
        expect(compareDraft(good, { tag: 'v1.0.0', body })).toEqual([]);
        expect(compareDraft(undefined, { tag: 'v1.0.0', body })).toHaveLength(3);
        expect(compareDraft({ ...good, assets: [] }, { tag: 'v1.0.0', body, assets: expectedAssets('v1.0.0') })).toEqual([
            expect.stringMatching(/^assets: missing /),
        ]);
    });
});

describe('REQ_REL_RELEASEACTION AC-7: the workflow verify command against a stubbed GitHub', () => {
    const verifyStep = steps[iVerify];
    const body = '## v1.0.0 - T\n\nBody.';
    const allAssets = expectedAssets('v1.0.0').map((name: string) => ({ name, state: 'uploaded', size: 1024 }));

    /** Runs the workflow's verify command with `fetch` replaced by a stub that serves `release`. */
    function verifyWith(release: unknown, opts: { status?: number; token?: string } = {}) {
        const dir = tmp();
        const bodyFile = path.join(dir, 'release-body.md');
        fs.writeFileSync(bodyFile, body + '\n');
        const log = path.join(dir, 'calls.json');
        const stub = path.join(dir, 'stub.mjs');
        fs.writeFileSync(stub, [
            "import { appendFileSync } from 'node:fs';",
            'globalThis.fetch = async (url, init) => {',
            `  appendFileSync(${JSON.stringify(log)}, JSON.stringify({ url, auth: init.headers.Authorization }) + '\\n');`,
            `  return { ok: ${(opts.status ?? 200) === 200}, status: ${opts.status ?? 200}, json: async () => (${JSON.stringify(release)}) };`,
            '};',
        ].join('\n'));
        const env = { GITHUB_REF_NAME: 'v1.0.0', RUNNER_TEMP: dir, GITHUB_REPOSITORY: 'enthali/jarvis' };
        const r = runStep(verifyStep, env, { env: { GH_TOKEN: opts.token ?? 'tok' }, nodeArgs: ['--import', 'file:///' + stub.replace(/\\/g, '/')] });
        const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [];
        return { ...r, calls };
    }

    it('passes for a matching release with all seven VSIX assets and asked GitHub for exactly that release id', () => {
        const r = verifyWith({ name: 'v1.0.0', body, prerelease: false, assets: allAssets });
        expect(r).toMatchObject({ code: 0, err: '' });
        expect(r.calls).toEqual([{ url: 'https://api.github.com/repos/enthali/jarvis/releases/4242', auth: 'Bearer tok' }]);
    });

    it.each([
        ['title', { name: 'v1.0.0-x', body, prerelease: false, assets: allAssets }, /name:/],
        ['body', { name: 'v1.0.0', body: 'GitHub generated notes', prerelease: false, assets: allAssets }, /body:/],
        ['channel', { name: 'v1.0.0', body, prerelease: true, assets: allAssets }, /prerelease:/],
        ['missing VSIX asset', { name: 'v1.0.0', body, prerelease: false, assets: allAssets.slice(1) }, /assets: missing jarvis-core-1\.0\.0\.vsix/],
        ['no assets', { name: 'v1.0.0', body, prerelease: false, assets: [] }, /assets: missing /],
        ['starter empty asset', { name: 'v1.0.0', body, prerelease: false, assets: [{ name: allAssets[0].name, state: 'starter', size: 0 }, ...allAssets.slice(1)] }, /assets: incomplete jarvis-core-1\.0\.0\.vsix \(state "starter", size 0\)/],
        ['zero-size uploaded asset', { name: 'v1.0.0', body, prerelease: false, assets: [{ name: allAssets[0].name, state: 'uploaded', size: 0 }, ...allAssets.slice(1)] }, /assets: incomplete jarvis-core-1\.0\.0\.vsix \(size 0\)/],
    ])('exits non-zero for a release with the wrong %s, so the next steps do not run', (_n, release, field) => {
        const r = verifyWith(release);
        expect(r.code).toBe(1);
        expect(r.err).toMatch(field);
        expect(r.err).toMatch(/does not match v1\.0\.0/);
    });

    it('exits non-zero when GitHub answers 404 or no token is set', () => {
        expect(verifyWith({}, { status: 404 }).code).toBe(1);
        const noToken = verifyWith({ name: 'v1.0.0', body, prerelease: false, assets: allAssets }, { token: '' });
        expect(noToken.code).toBe(1);
        expect(noToken.err).toMatch(/GH_TOKEN/);
        expect(noToken.calls).toEqual([]);
    });
});

describe('REQ_REL_RELEASEACTION AC-6/AC-7, SPEC_REL_RELEASEACTION AC-3/AC-5: release.yml order and gates', () => {
    it('runs extract, packaging, find, draft, verify, publish and Marketplace in that order, each once', () => {
        expect([iExtract, iFind, iCreate, iVerify, iPublish].every(i => i >= 0)).toBe(true);
        expect(steps.filter(s => (s.run ?? '').includes('release-notes-publication.mjs extract'))).toHaveLength(1);
        expect(steps.filter(s => (s.run ?? '').includes('release-notes-publication.mjs verify'))).toHaveLength(1);
        expect(packaging).toHaveLength(7);
        expect(marketplace).toHaveLength(7);
        expect(iExtract).toBeLessThan(Math.min(...packaging.map(p => p.i)));
        expect(iExtract).toBeLessThan(indexOf(s => s.run === 'npm ci'));
        expect(Math.max(...packaging.map(p => p.i))).toBeLessThan(iFind);
        expect(iFind).toBeLessThan(iCreate);
        expect(iCreate).toBeLessThan(iVerify);
        expect(iVerify).toBeLessThan(iPublish);
        expect(iPublish).toBeLessThan(Math.min(...marketplace.map(m => m.i)));
    });

    it('creates only a draft with the committed body, the tag as title and no generated notes', () => {
        const w = steps[iCreate].with!;
        expect(steps[iCreate].id).toBe('create_release');
        expect(steps[iCreate].if).toBe("${{ steps.find_release.outputs.published != 'true' }}");
        expect(w.draft).toBe(true);
        expect(w.generate_release_notes).toBe(false);
        expect(w.name).toBe('${{ github.ref_name }}');
        expect(w.body_path).toBe('${{ runner.temp }}/release-body.md');
        expect(w).not.toHaveProperty('body');
        expect(w.prerelease).toBe("${{ endsWith(github.ref_name, '-pre') }}");
        const files = String(w.files).trim().split('\n').map(f => f.trim());
        expect(files).toHaveLength(7);
        for (const f of files) { expect(fs.existsSync(path.join(root, path.dirname(f))), f).toBe(true); }
    });

    it('the extract and the verify steps use the file the draft step reads, and verify runs on the found or created id', () => {
        expect(steps[iExtract].run).toContain('--out "$RUNNER_TEMP/release-body.md"');
        expect(steps[iVerify].id).toBe('verify_release');
        expect(steps[iVerify].if).toBeUndefined();
        expect(steps[iVerify].run).toContain('--body-file "$RUNNER_TEMP/release-body.md"');
        expect(steps[iVerify].run).toContain('--tag "$GITHUB_REF_NAME"');
        expect(steps[iVerify].run).toContain('--release-id "${{ steps.find_release.outputs.published == \'true\' && steps.find_release.outputs.id || steps.create_release.outputs.id }}"');
        expect(steps[iVerify].env?.GH_TOKEN).toBe('${{ github.token }}');
    });

    it('publishes only the verified id when no published Release exists, by clearing the draft flag, and nowhere else', () => {
        const pub = steps[iPublish];
        expect(pub.if).toBe("${{ steps.find_release.outputs.published != 'true' }}");
        expect(pub.run).toBe('gh api --method PATCH "repos/$GITHUB_REPOSITORY/releases/${{ steps.create_release.outputs.id }}" -F draft=false');
        expect(pub.env?.GH_TOKEN).toBe('${{ github.token }}');
        expect(rawWorkflow.match(/draft: false|draft=false/g)).toHaveLength(1);
        expect(rawWorkflow).not.toMatch(/gh release (create|edit)/);
        expect(rawWorkflow).not.toMatch(/generate_release_notes: true/);
    });

    it('lets nothing bypass a failed step: only the recovery guards and Marketplace continuation carry conditions', () => {
        expect(Object.keys(wf.jobs)).toEqual(['release']);
        const publishing = new Set(marketplace.map(({ s }) => s));
        const recovery = new Set([steps[iCreate], steps[iPublish]]);
        for (const s of steps) {
            expect(s['continue-on-error'], s.name ?? s.run).toBeUndefined();
            if (!publishing.has(s) && !recovery.has(s)) { expect(s.if, s.name ?? s.run).toBeUndefined(); }
        }
        expect(rawWorkflow.replace(/!cancelled\(\)/g, '')).not.toMatch(/always\(\)|failure\(\)|cancelled\(\)/);
    });

    it('lets a Marketplace step run only after the Release was verified and publish did not fail, even when an earlier publish step failed', () => {
        expect(steps[iFind].id).toBe('find_release');
        expect(steps[iVerify].id).toBe('verify_release');
        expect(steps[iPublish].id).toBe('publish_release');
        for (const { s, i } of marketplace) {
            expect(i).toBeGreaterThan(iPublish);
            expect(s.if).toBe("${{ !cancelled() && steps.verify_release.conclusion == 'success' && steps.publish_release.conclusion != 'failure' }}");
        }
    });

    it('keeps the trigger, the permissions and the OIDC publication of the earlier Changes', () => {
        const parsed = yaml.load(rawWorkflow) as { on: { push: { tags: string[] } }; permissions: Record<string, string> };
        expect(parsed.on.push.tags).toEqual(['v*']);
        expect(parsed.permissions).toEqual({ contents: 'write', 'id-token': 'write' });
        for (const { s } of marketplace) { expect(s.run).toMatch(/marketplace-publish\.mjs --extension enthali\.jarvis-[\w-]+ --package-path packages\/[\w-]+\/jarvis-[\w-]+-\*\.vsix \$CHANNEL_FLAG$/); }
    });
});

describe('REQ_REL_RELEASEACTION AC-8, SPEC_REL_RELEASEACTION AC-6: the Release Contract template', () => {
    const template = read('docs/Jarvis Contracts/release.md');

    it('has a User-checked Release notes goal that approves the exact public title and body before the tag push', () => {
        const row = template.split('\n').find(l => l.startsWith('| **Release notes** |'))!;
        expect(row).toBeDefined();
        expect(row).toMatch(/\| User \| open \|$/);
        const text = template.replace(/\s+/g, ' ');
        expect(text).toContain('the User-checked `Release notes` Goal is the single combined notes review and publication authorization');
        expect(text).toContain('exact public GitHub Release title (the tag) and body (the entry extracted from `docs/releasenotes.md` at P) before the tag is pushed');
    });

    it('documents an extract command that really runs, for both channels', () => {
        const command = /`node (scripts\/release-notes-publication\.mjs extract [^`]+)`/.exec(template)![1];
        const dir = tmp();
        for (const [tag, wantPre] of [['v0.37.0', false], ['v0.35.1-pre', true]] as const) {
            const out = path.join(dir, `${tag}.md`);
            const args = words(command.replace('{tag form}', tag).replace('{file}', out)).slice(1);
            expect(command).toContain('--tag {tag form}');
            const r = run(args);
            expect(r.code, r.err).toBe(0);
            expect(/\(Pre-Release\)/.test(fs.readFileSync(out, 'utf8').split('\n')[0])).toBe(wantPre);
        }
    });

    it('tells Admin@CrewN that a draft failure is a finding and that nothing is published then', () => {
        expect(template.replace(/\s+/g, ' ')).toContain('A verification failure of the draft GitHub Release leaves it unpublished, blocks Marketplace publication, and is a finding');
    });
});
