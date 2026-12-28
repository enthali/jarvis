// Bundles the Jarvis PIM webview-side assets (packages/pim/webview/*) into
// out/webview/. The Calendar view (DES_PIM_CALENDARVIEW) loads calendar.js and
// calendar.css from this folder only (localResourceRoots, CSP without remote
// sources). webview/ is excluded from the VSIX (.vscodeignore), so the CSS must
// be built into out/webview/ as well; build.js keeps bundling the extension.

const esbuild = require('esbuild');
const path = require('path');

/** @type {import('esbuild').BuildOptions} */
const baseOptions = {
    bundle: true,
    sourcemap: true,
    minify: process.argv.includes('--minify'),
    logLevel: 'info',
};

const builds = [
    {
        ...baseOptions,
        format: 'iife',
        platform: 'browser',
        target: 'es2020',
        entryPoints: [path.join(__dirname, 'webview', 'calendar.ts')],
        outfile: path.join(__dirname, 'out', 'webview', 'calendar.js'),
    },
    {
        ...baseOptions,
        entryPoints: [path.join(__dirname, 'webview', 'calendar.css')],
        outfile: path.join(__dirname, 'out', 'webview', 'calendar.css'),
    },
    {
        ...baseOptions,
        format: 'iife',
        platform: 'browser',
        target: 'es2020',
        entryPoints: [path.join(__dirname, 'webview', 'tasks.ts')],
        outfile: path.join(__dirname, 'out', 'webview', 'tasks.js'),
    },
    {
        ...baseOptions,
        entryPoints: [path.join(__dirname, 'webview', 'tasks.css')],
        outfile: path.join(__dirname, 'out', 'webview', 'tasks.css'),
    },
    {
        ...baseOptions,
        format: 'iife',
        platform: 'browser',
        target: 'es2020',
        entryPoints: [path.join(__dirname, 'webview', 'mailReply.ts')],
        outfile: path.join(__dirname, 'out', 'webview', 'mailReply.js'),
    },
    {
        ...baseOptions,
        entryPoints: [path.join(__dirname, 'webview', 'mailReply.css')],
        outfile: path.join(__dirname, 'out', 'webview', 'mailReply.css'),
    },
];

Promise.all(builds.map(options => esbuild.build(options)))
    .catch((e) => { console.error(e); process.exit(1); });
