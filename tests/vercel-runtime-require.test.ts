// SPDX-License-Identifier: MPL-2.0
/**
 * The serverless functions run on Vercel's nodejs24.x runtime, which starts Node
 * with `--no-experimental-require-module` and `--no-experimental-detect-module`
 * (measured 2026-09-14 with a throwaway function that returned process.execArgv).
 * Under those flags a CommonJS module cannot require() an ES module: it throws
 * ERR_REQUIRE_ESM. A developer's Node has require(esm) on by default, so a
 * dependency that pulls an ESM-only package into a CommonJS require chain loads
 * everywhere except production. jsdom 27 did exactly that: after the jsdom 30 bump
 * every render on lolly.tools answered 500. jsdom therefore goes into the MCP function
 * as one bundled file, `api/mcp/_jsdom.js` (scripts/lib/jsdom-fn-bundle.ts), and this
 * test loads that file rather than the package.
 *
 * The functions bundle every other package as `packages: 'external'`, some of them lazily, so the
 * committed bundles import cleanly and the failure only surfaces on the first
 * render. This test therefore imports each runtime dependency of the functions
 * (services/mcp and packages/node-shell) under the same flags, in a child process,
 * and fails on the first one that cannot load. Re-measure the flags with a function
 * that returns `process.execArgv` before relaxing this.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VERCEL_NODE_FLAGS = ['--no-experimental-require-module', '--no-experimental-detect-module'];
const FUNCTION_MANIFESTS = ['services/mcp/package.json', 'packages/node-shell/package.json'];

/** Workspace packages resolve to TypeScript sources here, not to what Vercel traces. */
const WORKSPACE_PREFIXES = ['@lolly/', '@lolly-tools/'];

function runtimeDependencies(): string[] {
  const names = new Set<string>();
  for (const rel of FUNCTION_MANIFESTS) {
    const pkg = JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8')) as { dependencies?: Record<string, string> };
    for (const name of Object.keys(pkg.dependencies ?? {})) {
      if (!WORKSPACE_PREFIXES.some(p => name.startsWith(p))) names.add(name);
    }
  }
  return [...names].sort();
}

test('every function runtime dependency loads under the Vercel Node flags', () => {
  const deps = runtimeDependencies();
  assert.ok(deps.includes('jsdom'), 'jsdom is the dependency this guard exists for; the manifests moved?');
  const packages = deps.filter(name => name !== 'jsdom');
  const script = `
    const failed = [];
    for (const name of ${JSON.stringify(packages)}) {
      try { await import(name); }
      catch (e) { failed.push(name + ': ' + (e && e.code ? e.code + ' ' : '') + String(e && e.message || e).split('\\n')[0]); }
    }
    if (failed.length) { console.error(failed.join('\\n')); process.exit(1); }
  `;
  const res = spawnSync(process.execPath, [...VERCEL_NODE_FLAGS, '--input-type=module', '-e', script], {
    cwd: ROOT, encoding: 'utf8', timeout: 120_000,
  });
  assert.equal(res.status, 0, `a function dependency cannot load on Vercel's runtime:\n${res.stderr.trim()}`);
});

test('the function carries a jsdom that loads and parses under the Vercel Node flags', () => {
  const fn = readFileSync(resolve(ROOT, 'api/mcp/[...path].js'), 'utf8');
  assert.match(fn, /["']\.\/_jsdom\.js["']/);
  assert.doesNotMatch(fn, /(?:from\s*|import\(\s*|require\(\s*)["']jsdom["']/, 'the function must not import the jsdom package');
  const script = `
    const { JSDOM } = await import('./api/mcp/_jsdom.js');
    const { window } = new JSDOM('<style>p{color:red}</style><p class="a">hi <b>x</b></p>');
    const p = window.document.querySelector('p:has(b)');
    const svg = new window.DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>', 'image/svg+xml');
    console.log([p.textContent, window.getComputedStyle(p).color, svg.documentElement.localName].join('|'));
  `;
  const res = spawnSync(process.execPath, [...VERCEL_NODE_FLAGS, '--input-type=module', '-e', script], { cwd: ROOT, encoding: 'utf8', timeout: 120_000 });
  assert.equal(res.status, 0, res.stderr.trim());
  assert.equal(res.stdout.trim(), 'hi x|rgb(255, 0, 0)|svg');
});
