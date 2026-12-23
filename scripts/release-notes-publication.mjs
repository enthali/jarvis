// Implementation: SPEC_REL_RELEASEACTION
// Requirements: REQ_REL_RELEASEACTION
// Extracts the public GitHub Release body from docs/releasenotes.md and verifies a draft release against it.
// Usage:
//   node scripts/release-notes-publication.mjs extract --tag <tag> --notes <file> --out <file>
//   node scripts/release-notes-publication.mjs verify --tag <tag> --body-file <file> --repo <owner/repo> --release-id <id>   (GH_TOKEN in the environment)

import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const TAG = /^v(\d+\.\d+\.\d+)(-pre)?$/;
const MARKETPLACE_PACKAGES = ['core', 'pim', 'pim-outlook-com', 'recorder', 'mcp', 'flow', 'kanban'];

/** Expected VSIX asset names for `tag`. */
export function expectedAssets(tag) {
    const { version } = parseTag(tag);
    return MARKETPLACE_PACKAGES.map(name => `jarvis-${name}-${version}.vsix`);
}

/** `{ version, prerelease, title }` of a release tag; throws for any other tag. */
export function parseTag(tag) {
    const match = TAG.exec(tag ?? '');
    if (!match) {
        throw new Error(`Invalid release tag "${tag}": expected vMAJOR.MINOR.PATCH or vMAJOR.MINOR.PATCH-pre.`);
    }
    return { version: match[1], prerelease: match[2] !== undefined, title: tag };
}

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The LF-normalised body (heading line included) of the one entry that belongs to `tag`; throws when it is missing, ambiguous, of the wrong channel or empty. */
export function extractReleaseBody(notes, tag) {
    const { version, prerelease } = parseTag(tag);
    const lines = notes.replace(/\r\n?/g, '\n').split('\n');
    const heading = new RegExp(`^##\\s+v${escapeRegExp(version)}(?=\\s|$)`);
    const starts = lines.flatMap((line, index) => (heading.test(line) ? [index] : []));

    if (starts.length === 0) { throw new Error(`Release notes for ${tag} are missing.`); }
    if (starts.length > 1) { throw new Error(`Release notes for ${tag} are ambiguous: ${starts.length} headings for version ${version}.`); }

    const start = starts[0];
    const marked = new RegExp(`^##\\s+v${escapeRegExp(version)}\\s+\\(Pre-Release\\)`).test(lines[start]);
    if (marked !== prerelease) {
        throw new Error(`Release notes for ${tag} are of the wrong channel: the heading "${lines[start].trim()}" ${marked ? 'is' : 'is not'} marked (Pre-Release).`);
    }

    let end = lines.findIndex((line, index) => index > start && /^##\s/.test(line));
    if (end === -1) { end = lines.length; }
    const section = lines.slice(start, end);
    while (section.length > 1 && section[section.length - 1].trim() === '') { section.pop(); }
    if (section.length > 1 && section[section.length - 1].trim() === '---') { section.pop(); }

    const content = section.slice(1).join('\n').trim();
    if (!content) { throw new Error(`Release notes for ${tag} are empty: the heading has no content.`); }
    return section.join('\n').trim();
}

const normalizeBody = text => (text ?? '').replace(/\r\n?/g, '\n').trim();

/** Names every field of a draft or published release that differs from the expectation; an empty list means it matches. */
export function compareDraft(release, { tag, body, assets }) {
    const { prerelease, title } = parseTag(tag);
    const differences = [];
    if (release?.name !== title) { differences.push(`name: expected "${title}", got "${release?.name}"`); }
    if (normalizeBody(release?.body) !== normalizeBody(body)) { differences.push('body: differs from the committed release notes'); }
    if (release?.prerelease !== prerelease) { differences.push(`prerelease: expected ${prerelease}, got ${release?.prerelease}`); }
    if (Array.isArray(assets)) {
        const byName = new Map((Array.isArray(release?.assets) ? release.assets : [])
            .filter(asset => asset?.name)
            .map(asset => [asset.name, asset]));
        const missing = assets.filter(name => !byName.has(name));
        if (missing.length > 0) { differences.push(`assets: missing ${missing.join(', ')}`); }
        const incomplete = assets.flatMap(name => {
            const asset = byName.get(name);
            if (!asset) { return []; }
            const reasons = [];
            if (asset.state !== 'uploaded') { reasons.push(`state "${asset.state}"`); }
            if (!(Number.isFinite(asset.size) && asset.size > 0)) { reasons.push(`size ${asset.size}`); }
            return reasons.length > 0 ? [`${name} (${reasons.join(', ')})`] : [];
        });
        if (incomplete.length > 0) { differences.push(`assets: incomplete ${incomplete.join(', ')}`); }
    }
    return differences;
}

/** Fetches the release by ID (the tag endpoint answers 404 for drafts) and throws when it does not match. */
export async function verifyDraft({ tag, body, repo, releaseId, token, assets, fetchImpl = fetch }) {
    if (!/^[\w-][\w.-]*\/[\w-][\w.-]*$/.test(repo ?? '')) { throw new Error(`Invalid repository "${repo}".`); }
    if (!/^\d+$/.test(String(releaseId ?? ''))) { throw new Error(`Invalid release id "${releaseId}".`); }
    const response = await fetchImpl(`https://api.github.com/repos/${repo}/releases/${releaseId}`, {
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
    });
    if (!response.ok) { throw new Error(`Fetching release ${releaseId} failed: HTTP ${response.status}.`); }
    const differences = compareDraft(await response.json(), { tag, body, assets });
    if (differences.length > 0) { throw new Error(`Release ${releaseId} does not match ${tag}:\n  ${differences.join('\n  ')}`); }
}

function parseArgs(argv) {
    const options = {};
    for (let i = 0; i < argv.length; i += 2) {
        if (!argv[i].startsWith('--') || argv[i + 1] === undefined) { throw new Error(`Unexpected argument "${argv[i]}".`); }
        options[argv[i].slice(2)] = argv[i + 1];
    }
    return options;
}

function required(options, ...names) {
    for (const name of names) {
        if (!options[name]) { throw new Error(`Missing --${name}.`); }
    }
}

/** Runs one command; returns without a file written when it throws. */
export async function main(argv, env = process.env) {
    const [command, ...rest] = argv;
    const options = parseArgs(rest);
    if (command === 'extract') {
        required(options, 'tag', 'notes', 'out');
        rmSync(options.out, { force: true });
        const body = extractReleaseBody(readFileSync(options.notes, 'utf8'), options.tag);
        writeFileSync(options.out, body + '\n');
    } else if (command === 'verify') {
        required(options, 'tag', 'body-file', 'repo', 'release-id');
        if (!env.GH_TOKEN) { throw new Error('GH_TOKEN is not set.'); }
        await verifyDraft({
            tag: options.tag,
            body: readFileSync(options['body-file'], 'utf8'),
            repo: options.repo,
            releaseId: options['release-id'],
            token: env.GH_TOKEN,
            assets: expectedAssets(options.tag),
        });
    } else {
        throw new Error('Usage: release-notes-publication.mjs extract|verify ...');
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main(process.argv.slice(2)).catch(err => {
        console.error(`release-notes-publication: ${err.message}`);
        process.exit(1);
    });
}
