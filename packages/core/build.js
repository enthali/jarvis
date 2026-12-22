// Bundles the Jarvis core extension into out/extension.js and the standalone
// AHP worker process entry into out/ahpWorker.js.
// Rationale: in the npm-workspaces monorepo, vsce cannot collect hoisted
// production deps (they resolve to ../../node_modules and are rejected). Bundling
// inlines the runtime dependencies so the extension ships self-contained files
// and can be packaged with `vsce package --no-dependencies`.

const esbuild = require('esbuild');
const path = require('path');

const outdir = path.join(__dirname, 'out');
const minify = process.argv.includes('--minify');

/** @type {import('esbuild').BuildOptions} */
const extensionOptions = {
    entryPoints: [path.join(__dirname, 'src', 'extension.ts')],
    bundle: true,
    outfile: path.join(outdir, 'extension.js'),
    external: ['vscode'],
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    sourcemap: true,
    minify,
    logLevel: 'info',
};

/** @type {import('esbuild').BuildOptions} */
const workerOptions = {
    entryPoints: [path.join(__dirname, 'src', 'engine', 'ahp', 'workerMain.ts')],
    bundle: true,
    outfile: path.join(outdir, 'ahpWorker.js'),
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    sourcemap: true,
    minify,
    logLevel: 'info',
};

async function main() {
    await Promise.all([esbuild.build(extensionOptions), esbuild.build(workerOptions)]);
}

main().catch((e) => { console.error(e); process.exit(1); });
