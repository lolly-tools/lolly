// SPDX-License-Identifier: MPL-2.0
/**
 * Exports the pictures of the docs example bank (docs/examples/bank.json) with the Lolly
 * CLI, in Lolly Demo, so each one is a real export with its Content Credentials.
 *
 *   node scripts/build-docs-examples.ts                 every example without a picture
 *   node scripts/build-docs-examples.ts --all           every example
 *   node scripts/build-docs-examples.ts --only=a,b      the ones named
 *
 * Tools that need a browser use the built web shell: run `pnpm run build:web` first, or set
 * LOLLY_WEB_DIST to a folder that has one.
 */
import { spawn } from 'node:child_process';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { EXAMPLES, EXAMPLES_DIR, exampleFile, exampleRendered, exampleValue, type DocsExample } from '../docs/examples.ts';

const ROOT = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const only = args.find(a => a.startsWith('--only='))?.slice('--only='.length).split(',').filter(Boolean);
const unknown = only?.filter(id => !EXAMPLES.some(e => e.id === id)) ?? [];
if (unknown.length) {
  console.error(`No example called ${unknown.join(', ')} in docs/examples/bank.json`);
  process.exit(1);
}
const queue = EXAMPLES.filter(e => (only ? only.includes(e.id) : args.includes('--all') || !exampleRendered(e)));

function render(e: DocsExample): Promise<boolean> {
  const out = resolve(EXAMPLES_DIR, exampleFile(e));
  const started = Date.now();
  const child = spawn(process.execPath, [
    'shells/cli/bin/lolly.ts', e.tool,
    ...Object.entries(e.values).map(([key, value]) => `--input.${key}=${exampleValue(value)}`),
    ...(e.look ? [`--_themes=${JSON.stringify({ '': e.look[0], colourway: e.look[1] })}`] : []),
    // A raster picture is saved at the size the page needs. The tool's own size is in the link.
    ...(e.format === 'svg' ? [] : [`--width=${e.w}`, `--height=${e.h}`]),
    `--export=${e.format}`, `--output=${out}`,
  ], { cwd: ROOT, env: { ...process.env, LOLLY_PROFILE: 'lolly-demo' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', d => { log += d; });
  child.stderr.on('data', d => { log += d; });
  return new Promise(done => child.on('close', code => {
    let bytes = 0;
    try { const s = statSync(out); if (s.mtimeMs >= started - 1000) bytes = s.size; } catch { /* no file */ }
    // The CLI leaves a nested picture out and still succeeds, so read its warning too.
    const ok = code === 0 && bytes > 0 && !/could not be found/i.test(log);
    console.log(`${ok ? '✓' : '✖'}  ${e.id} ${Math.round(bytes / 1024)} KB, ${Math.round((Date.now() - started) / 1000)} s`);
    if (!ok) console.log(log.trim().split('\n').slice(-6).join('\n'));
    done(ok);
  }));
}

let failed = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let e = queue.shift(); e; e = queue.shift()) if (!await render(e)) failed++;
}));
process.exit(failed ? 1 : 0);
