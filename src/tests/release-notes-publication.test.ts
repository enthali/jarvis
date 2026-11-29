/**
 * SPEC_REL_RELEASEACTION AC-1, AC-2, AC-4: the extraction and draft verification helper, without a network or a real release.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
// @ts-expect-error plain ESM script without declarations
import { parseTag, extractReleaseBody, verifyDraft, main } from '../../scripts/release-notes-publication.mjs';

const NOTES = [
    '# Release Notes', '',
    '## v0.37.0 - Actors in Git Worktrees', '', 'Stable body.', '', '### Added', '- one', '', '---', '',
    '## v0.36.1 (Pre-Release) - Fix', '', 'Pre body.', '', '---', '',
    '## v0.36.0 - Older', '', 'Old body.', '', '---', '',
].join('\n');

describe('parseTag', () => {
    it('accepts stable and -pre tags and rejects others', () => {
        expect(parseTag('v1.2.3')).toEqual({ version: '1.2.3', prerelease: false, title: 'v1.2.3' });
        expect(parseTag('v1.2.3-pre').prerelease).toBe(true);
        for (const bad of ['1.2.3', 'v1.2', 'v1.2.3-rc', 'v1.2.3-pre2', '']) { expect(() => parseTag(bad)).toThrow(/Invalid release tag/); }
    });
});

describe('extractReleaseBody', () => {
    it('selects the stable entry with heading, without the separator, and LF-normalised', () => {
        const body = extractReleaseBody(NOTES.replace(/\n/g, '\r\n'), 'v0.37.0');
        expect(body).toBe('## v0.37.0 - Actors in Git Worktrees\n\nStable body.\n\n### Added\n- one');
    });

    it('selects the pre-release entry for a -pre tag', () => {
        expect(extractReleaseBody(NOTES, 'v0.36.1-pre')).toBe('## v0.36.1 (Pre-Release) - Fix\n\nPre body.');
    });

    it('fails for missing, wrong-channel, ambiguous and empty entries', () => {
        expect(() => extractReleaseBody(NOTES, 'v0.99.0')).toThrow(/missing/);
        expect(() => extractReleaseBody(NOTES, 'v0.36.0-pre')).toThrow(/wrong channel/);
        expect(() => extractReleaseBody(NOTES, 'v0.36.1')).toThrow(/wrong channel/);
        expect(() => extractReleaseBody(NOTES + '\n## v0.37.0 - Again\n\ntext\n', 'v0.37.0')).toThrow(/ambiguous/);
        expect(() => extractReleaseBody('## v1.0.0 - Title\n\n---\n', 'v1.0.0')).toThrow(/empty/);
    });

    it('reads the channel from (Pre-Release) after the version, whatever follows it', () => {
        const notes = '## v0.38.0 (Pre-Release) \u2014 Title\n\nBody.\n';
        expect(() => extractReleaseBody(notes, 'v0.38.0')).toThrow(/wrong channel/);
        expect(extractReleaseBody(notes, 'v0.38.0-pre')).toBe('## v0.38.0 (Pre-Release) \u2014 Title\n\nBody.');
    });

    it('does not take a longer version for a prefix match', () => {
        expect(() => extractReleaseBody('## v0.37.01 - Other\n\ntext\n', 'v0.37.0')).toThrow(/missing/);
    });
});

describe('verifyDraft', () => {
    const body = '## v1.0.0 - T\n\nBody.';
    const respond = (data: object, ok = true, status = 200) => async () => ({ ok, status, json: async () => data });
    const run = (data: object, extra: object = {}, ok = true) => verifyDraft({ tag: 'v1.0.0', body, repo: 'o/r', releaseId: '7', token: 't', fetchImpl: respond(data, ok, ok ? 200 : 500), ...extra });

    it('accepts a matching draft, ignoring CRLF and outer whitespace', async () => {
        await expect(run({ name: 'v1.0.0', body: '\r\n## v1.0.0 - T\r\n\r\nBody.\r\n', prerelease: false })).resolves.toBeUndefined();
    });

    it('names the mismatching field and fetches by release id', async () => {
        let url = '';
        const fetchImpl = async (u: string) => { url = u; return { ok: true, status: 200, json: async () => ({ name: 'x', body: 'other', prerelease: true }) }; };
        await expect(run({}, { fetchImpl })).rejects.toThrow(/name:[\s\S]*body:[\s\S]*prerelease:/);
        expect(url).toBe('https://api.github.com/repos/o/r/releases/7');
    });

    it('fails on an API error and on invalid input', async () => {
        await expect(run({}, {}, false)).rejects.toThrow(/HTTP 500/);
        await expect(run({}, { releaseId: 'abc' })).rejects.toThrow(/Invalid release id/);
        await expect(run({}, { repo: 'nope' })).rejects.toThrow(/Invalid repository/);
        await expect(run({}, { repo: '../r' })).rejects.toThrow(/Invalid repository/);
    });
});

describe('main', () => {
    let tmp = '';
    afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

    it('writes the body file on success and none on failure', async () => {
        tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-'));
        const notes = path.join(tmp, 'notes.md');
        const out = path.join(tmp, 'body.md');
        fs.writeFileSync(notes, NOTES);
        await main(['extract', '--tag', 'v0.37.0', '--notes', notes, '--out', out]);
        expect(fs.readFileSync(out, 'utf8')).toMatch(/^## v0\.37\.0 - Actors in Git Worktrees\n[\s\S]*- one\n$/);

        const failed = path.join(tmp, 'none.md');
        await expect(main(['extract', '--tag', 'v0.99.0', '--notes', notes, '--out', failed])).rejects.toThrow(/missing/);
        expect(fs.existsSync(failed)).toBe(false);
        await expect(main(['verify', '--tag', 'v0.37.0', '--body-file', out, '--repo', 'o/r', '--release-id', '1'], {})).rejects.toThrow(/GH_TOKEN/);
    });
});
