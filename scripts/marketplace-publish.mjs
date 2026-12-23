// Implementation: SPEC_REL_MKTPUBLISH
// Requirements: REQ_REL_MKTPUBLISH
// Publishes one packaged VSIX to the Marketplace by OIDC, idempotently: skips a version that is already listed and retries transient failures.
// Usage:
//   node scripts/marketplace-publish.mjs --extension <publisher.name> --package-path <vsix or glob> [--pre-release]

import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const VSIX = /^jarvis-[\w-]+?-(\d+\.\d+\.\d+)\.vsix$/;
const ATTEMPTS = 3;
const PAUSES_MS = [15_000, 45_000];

/** The MAJOR.MINOR.PATCH of a `jarvis-<name>-<version>.vsix` file name; throws for any other name. */
export function versionFromVsix(file) {
    const match = VSIX.exec(path.basename(file ?? ''));
    if (!match) { throw new Error(`Cannot read a version from "${file}": expected jarvis-<name>-MAJOR.MINOR.PATCH.vsix.`); }
    return match[1];
}

/** True when `version` is among the versions of a `vsce show --json` result. */
export function isListed(versions, version) {
    return Array.isArray(versions) && versions.includes(version);
}

/** Version numbers out of `vsce show --json` output, tolerating warning lines before the JSON; undefined when unreadable. */
export function parseShowOutput(output) {
    const start = (output ?? '').indexOf('{');
    if (start < 0) { return undefined; }
    try {
        const parsed = JSON.parse(output.slice(start));
        return Array.isArray(parsed.versions) ? parsed.versions.map(entry => entry.version) : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Skip when listed, else publish with retries. `show` resolves to the listed versions or undefined when unknown;
 * `publish` resolves to true on success. Resolves to 'skipped', 'published' or 'listed-after-failure'; rejects after the last failed attempt.
 */
export async function publishIdempotent({ extension, version, show, publish, sleep, log = () => undefined, attempts = ATTEMPTS, pausesMs = PAUSES_MS }) {
    if (isListed(await show(), version)) {
        log(`${extension} ${version} is already published; skipping.`);
        return 'skipped';
    }
    for (let attempt = 1; attempt <= attempts; attempt++) {
        if (await publish()) {
            log(`${extension} ${version} published${attempt > 1 ? ` on attempt ${attempt}` : ''}.`);
            return 'published';
        }
        if (attempt === attempts) { break; }
        const pause = pausesMs[Math.min(attempt - 1, pausesMs.length - 1)];
        log(`Publishing ${extension} ${version} failed (attempt ${attempt} of ${attempts}); retrying in ${pause / 1000} s.`);
        await sleep(pause);
        if (isListed(await show(), version)) {
            log(`${extension} ${version} is listed after the failed attempt; treating it as published.`);
            return 'listed-after-failure';
        }
    }
    throw new Error(`Publishing ${extension} ${version} failed after ${attempts} attempts.`);
}

/** The single file a `--package-path` names; a `*` in the file name is matched in its folder. */
export function resolvePackage(packagePath, list = dir => readdirSync(dir)) {
    if (!packagePath.includes('*')) { return packagePath; }
    const dir = path.dirname(packagePath);
    const pattern = new RegExp(`^${path.basename(packagePath).split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
    const matches = list(dir).filter(name => pattern.test(name));
    if (matches.length !== 1) { throw new Error(`Expected exactly one file for "${packagePath}", found ${matches.length}.`); }
    return path.join(dir, matches[0]);
}

export function parseArgs(argv) {
    const options = { preRelease: false };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--pre-release') { options.preRelease = true; }
        else if ((argv[i] === '--extension' || argv[i] === '--package-path') && argv[i + 1] !== undefined) { options[argv[i].slice(2)] = argv[++i]; }
        else { throw new Error(`Unexpected argument "${argv[i]}".`); }
    }
    for (const name of ['extension', 'package-path']) {
        if (!options[name]) { throw new Error(`Missing --${name}.`); }
    }
    return options;
}

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function runVsce(args, capture) {
    return spawnSync(npx, ['vsce', ...args], { encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit', shell: process.platform === 'win32' });
}

export async function main(argv, vsce = runVsce, sleep = ms => new Promise(resolve => setTimeout(resolve, ms))) {
    const options = parseArgs(argv);
    const vsix = resolvePackage(options['package-path']);
    const version = versionFromVsix(vsix);
    const extension = options.extension;
    await publishIdempotent({
        extension,
        version,
        show: async () => {
            const result = vsce(['show', extension, '--json'], true);
            return result.status === 0 ? parseShowOutput(result.stdout) : undefined;
        },
        publish: async () => vsce(['publish', '--oidc', '--packagePath', vsix, '--no-dependencies', ...(options.preRelease ? ['--pre-release'] : [])], false).status === 0,
        sleep,
        log: message => console.log(`marketplace-publish: ${message}`),
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main(process.argv.slice(2)).catch(err => {
        console.error(`marketplace-publish: ${err.message}`);
        process.exit(1);
    });
}
