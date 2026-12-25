// SPDX-License-Identifier: MPL-2.0
/**
 * Bundles the MCP serverless handler into a single self-contained
 * `api/mcp/[...path].js` - a catch-all so ONE function serves the JSON-RPC
 * endpoint (`/api/mcp`), the OAuth flow (`/api/mcp/{register,authorize,token}`),
 * and the `/.well-known/oauth-*` discovery docs (routed in via vercel.json).
 *
 * WHY THIS EXISTS
 * Vercel's @vercel/node builder transpiles each `.ts` file to `.js` individually
 * but leaves import *specifiers* untouched. The repo deliberately writes explicit
 * `.ts` extensions (so Node can run the sources directly - see CLAUDE.md), so the
 * traced function ends up full of `import ... from './x.ts'` pointing at files
 * that are now `x.js` → `ERR_MODULE_NOT_FOUND` at runtime.
 *
 * esbuild resolves and inlines ALL first-party code (api entry + services/mcp +
 * engine, following the `.ts` specifiers correctly) into one module. node_modules
 * stay EXTERNAL (`packages: 'external'`) so Vercel's file-tracer includes them
 * normally - this keeps native/wasm deps (@resvg/resvg-js, harfbuzz) out of the
 * bundle where esbuild would choke on them.
 *
 * jsdom is the exception. It is CommonJS and requires packages that are ES modules
 * only, and Vercel starts Node with `--no-experimental-require-module`, under which
 * that throws ERR_REQUIRE_ESM. So it is bundled into its own file, `api/mcp/_jsdom.js`
 * (scripts/lib/jsdom-fn-bundle.ts), and the function imports that instead.
 *
 * Runs during the Vercel build (see `build:mcp-fn` in package.json / vercel.json
 * buildCommand). The output `api/mcp/[...path].js` (a catch-all route) is
 * generated and committed (so it's present at Vercel function-detection time);
 * the buildCommand regenerates it fresh on every deploy. Only the sibling
 * `api/mcp/[...path].js.map` is git-ignored.
 *
 * A second bundle, `api/mcp/_woff2-worker.js`, is the worker thread one WOFF2 font decodes in
 * (packages/node-shell/src/woff2-worker.ts): one thread and one fresh instance of the
 * decoder module per font. The main bundle compiles the module
 * (packages/node-shell/wasm/woff2-kernel/woff2-kernel.wasm, carried by vercel.json's includeFiles) and
 * hands it to the thread, and refers to the worker as
 * `new URL('./_woff2-worker.js', import.meta.url)` (woff2-node.ts) for the tracer.
 */
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertNoBareWorkspaceImports, workspaceAliases } from './lib/workspace-aliases.ts';
import { buildPageWalkScript } from '../packages/node-shell/src/page-walk-bundle.ts';
import { JSDOM_FN_FILE, bundleJsdom } from './lib/jsdom-fn-bundle.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Catch-all route file: api/mcp/[...path].js (the dir must exist for esbuild).
const outfile = path.join(root, 'api/mcp/[...path].js');
const ABSENT_RUNTIMES = ['onnxruntime-node', '@huggingface/transformers', '@napi-rs/canvas', 'phonemizer'];
const ABSENT_STUB = path.join(root, 'scripts/mcp-fn-absent-runtime.ts');
const PAGE_WALK_STUB = path.join(root, 'scripts/mcp-fn-page-walk.ts');

// The function carries every emoji set as the gzipped bundle the repository keeps
// (vercel.json includeFiles), so its 250 MiB limit is not spent on expanded SVG
// strings. A registered set with no bundle would be a set the function cannot draw.
const packs = path.join(root, 'community/emoji-packs');
const registered = JSON.parse(await readFile(path.join(packs, 'index.json'), 'utf8')) as { assets: { id: string; formats?: { url?: string }[] }[] };
for (const asset of registered.assets) {
  const name = path.basename(asset.formats?.[0]?.url ?? '');
  if (!name.includes('-')) throw new Error(`Emoji bundle ${name} does not match the function's exclusion pattern`);
  if (!existsSync(path.join(packs, `${name}.gz`))) throw new Error(`Emoji set ${asset.id} has no ${name}.gz in community/emoji-packs`);
}

await mkdir(path.dirname(outfile), { recursive: true });

// url-shot's vector capture injects the page-walk script into the captured page.
// The function has no esbuild to build it with, so it goes in as text here. Its
// names stay as written: this text is committed source, and a minifier's short
// names can spell a tracker call (Google Analytics' two-letter one) that
// tests/no-trackers.test.ts refuses.
const pageWalk = await buildPageWalkScript({ mangle: false });

await build({
  entryPoints: [path.join(root, 'services/mcp/src/vercel-entry.ts')],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  // node_modules stay external - Vercel's tracer bundles them into the function.
  packages: 'external',
  // …but the workspace packages ARE first-party source: alias each to its real
  // entry so esbuild inlines it rather than leaving a bare, dangling import. Left
  // external, `@lolly-tools/<pkg>/<sub>` resolves at runtime to a TYPESCRIPT file
  // that is not in the deployed function - ERR_MODULE_NOT_FOUND on every request,
  // the whole service 500ing on module load rather than failing the build. A
  // hand-kept list did that on 2026-08-01 (a core subpath) and 2026-09-10
  // (node-shell/asset-bytes, a package the list never covered), so the aliases
  // now come from each package's own exports map (scripts/lib/workspace-aliases.ts).
  alias: {
    // The on-device ML/speech runtimes are aliased to a module that rejects on
    // import (see scripts/mcp-fn-absent-runtime.ts): the function never runs them
    // and, left as bare `import('onnxruntime-node')` strings, Vercel's tracer packs
    // hundreds of MB of native binaries into a function capped at 250 MB.
    ...Object.fromEntries(ABSENT_RUNTIMES.map((p) => [p, ABSENT_STUB])),
    ...workspaceAliases(root),
  },
  define: { __LOLLY_PAGE_WALK__: JSON.stringify(pageWalk) },
  // The page walk's builder, swapped for the module that hands back the text above
  // (see scripts/mcp-fn-page-walk.ts for why it cannot ride along).
  plugins: [{
    name: 'page-walk-prebuilt',
    setup(b) { b.onResolve({ filter: /(^|\/)page-walk-bundle\.ts$/ }, () => ({ path: PAGE_WALK_STUB })); },
  }, {
    name: 'jsdom-beside-the-function',
    setup(b) { b.onResolve({ filter: /^jsdom$/ }, () => ({ path: `./${JSDOM_FN_FILE}`, external: true })); },
  }],
  banner: { js: '// GENERATED by scripts/build-mcp-fn.ts - do not edit by hand.' },
  logLevel: 'info',
});

// The size guard the api-bundles CI job runs: a bundle that names one of the
// heavy runtimes would be traced into the function and fail the deploy, so fail
// the build here instead, where the cause is in view.
const bundled = await readFile(outfile, 'utf-8');
// Only import/require forms count: the tracer follows those, not the package
// names node-shell prints in its "install X" refusals. A require made with
// createRequire, `createRequire(import.meta.url)('<pkg>')`, counts too: the alias
// above never sees it, so it would load the real package wherever it is on disk.
const leaked = ABSENT_RUNTIMES.filter((p) => {
  const name = p.replace(/[/@.-]/g, '\\$&');
  return new RegExp(`(?:import|require)\\(\\s*["']${name}["']|from\\s*["']${name}["']|createRequire\\w*\\([^()]*\\)\\(\\s*["']${name}["']`).test(bundled);
});
if (leaked.length) {
  console.error(`✗ api/mcp/[...path].js still references ${leaked.join(', ')} - the Vercel tracer would pack them into the function`);
  process.exit(1);
}
// The other direction: a workspace import that escaped the alias map would be
// missing from the function entirely (see scripts/lib/workspace-aliases.ts).
assertNoBareWorkspaceImports(bundled, 'api/mcp/[...path].js');
console.log('✓ bundled api/mcp/[...path].js');

if (/(?:from\s*|import\(\s*|require\(\s*)["']jsdom["']/.test(bundled) || !bundled.includes(JSDOM_FN_FILE)) {
  console.error(`✗ api/mcp/[...path].js must import ./${JSDOM_FN_FILE}, not the jsdom package - it cannot load on Vercel`);
  process.exit(1);
}
await bundleJsdom(root, path.join(root, 'api/mcp', JSDOM_FN_FILE));
console.log(`✓ bundled api/mcp/${JSDOM_FN_FILE}`);

// The WOFF2 decode worker (see the header): one font per thread, the module handed in.
const woff2Out = path.join(root, 'api/mcp/_woff2-worker.js');
await build({
  entryPoints: [path.join(root, 'packages/node-shell/src/woff2-worker.ts')],
  outfile: woff2Out,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  packages: 'external',
  alias: workspaceAliases(root),
  banner: { js: '// GENERATED by scripts/build-mcp-fn.ts - do not edit by hand.' },
  logLevel: 'info',
});
const woff2Worker = await readFile(woff2Out, 'utf-8');
assertNoBareWorkspaceImports(woff2Worker, 'api/mcp/_woff2-worker.js');
if (!woff2Worker.includes('woff2_run') || /from\s*["']woff2-encoder/.test(woff2Worker)) {
  console.error('✗ api/mcp/_woff2-worker.js does not run the woff2 decoder module - WOFF2 fonts would not decode');
  process.exit(1);
}
if (!bundled.includes('_woff2-worker.js')) {
  console.error('✗ api/mcp/[...path].js does not refer to _woff2-worker.js - the tracer would leave the worker out');
  process.exit(1);
}
console.log('✓ bundled api/mcp/_woff2-worker.js');
