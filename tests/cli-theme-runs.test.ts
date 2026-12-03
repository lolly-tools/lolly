// SPDX-License-Identifier: MPL-2.0
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runAllThemes, singleThemeChoice } from '../shells/cli/src/themes.ts';
import { CliError, exitCodeFor } from '../shells/cli/src/exit-codes.ts';
import { runToolCli } from '../shells/cli/src/run.ts';
import { runDesignSession } from '../shells/cli/src/design-session.ts';
import { buildDesignLolly } from '../packages/node-shell/src/rebrand/pipeline.ts';
import { configureOutput, resetOutput } from '../shells/cli/src/output.ts';

// These links are pinned on the starter design system, which states light and dark and no
// colourway. A pack with colourways (SUSE) adds its default colourway to a named theme's link.
process.env.LOLLY_PROFILE = 'lolly-start';

const root = await mkdtemp(join(tmpdir(), 'lolly-theme-runs-'));
after(() => rm(root, { recursive: true, force: true }));

async function shared(params: Record<string, string>): Promise<string> {
  resetOutput(); configureOutput({ quiet: true });
  const write = process.stdout.write;
  let out = '';
  process.stdout.write = ((chunk: unknown, ...args: unknown[]) => {
    if (typeof chunk !== 'string' && !(chunk instanceof Uint8Array)) return true;
    const text = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString();
    if (!text.startsWith('http')) return write.call(process.stdout, chunk);
    out += text;
    const cb = args.at(-1); if (typeof cb === 'function') cb();
    return true;
  }) as typeof process.stdout.write;
  try { await runToolCli({ toolId: 'wordmark', params, share: true }); return out; }
  finally { process.stdout.write = write; }
}

test('--theme on an ordinary run resolves to the same choices as --_themes', async () => {
  const dark = await shared({ theme: 'dark', 'input.text': 'Northwind' });
  const explicit = await shared({ _themes: '{"":"dark"}', 'input.text': 'Northwind' });
  assert.equal(dark, explicit);
  assert.ok(dark.startsWith('http'));
  await assert.rejects(shared({ theme: 'missing' }), /does not declare/);
  assert.throws(() => singleThemeChoice({ theme: 'dark', _themes: '{}' }, false), /both choose/);
  assert.throws(() => singleThemeChoice({ theme: 'dark', themes: 'all' }, true), /Use one/);
});

test('every theme runs after a failure and the worst exit code wins', async () => {
  resetOutput();
  const visited: string[] = [];
  const runs = ['first', 'second', 'last'].map(theme => ({ theme }));
  await assert.rejects(runAllThemes(runs, async ({ theme }) => {
    visited.push(theme);
    if (theme === 'first') throw new CliError('First failed.', 3, 'FIRST');
    if (theme === 'second') throw new CliError('Second failed.', 2, 'SECOND');
  }), error => {
    assert.equal(exitCodeFor(error), 3);
    assert.match((error as Error).message, /first: First failed\.\nsecond: Second failed\./);
    return true;
  });
  assert.deepEqual(visited, ['first', 'second', 'last']);
});

test('a saved session writes a later theme after an earlier render fails', async () => {
  resetOutput(); configureOutput({ quiet: true });
  const tokens = join(root, 'tokens.json');
  await writeFile(tokens, JSON.stringify({ $themes: [{ name: 'first' }, { name: 'second' }, { name: 'last' }] }));
  const { bytes } = await buildDesignLolly({
    session: { values: { boxes: [], __toolId: 'design', __label: 'Northwind' }, mediaRefs: [] },
    media: new Map(), name: 'Northwind', exportedAt: '2026-11-29T00:00:00.000Z',
  });
  const visited: string[] = [];
  await assert.rejects(runDesignSession('session.lolly', bytes, { export: 'svg', output: join(root, 'out.svg'), themes: 'all', file: tokens }, undefined, async (_bytes, opts) => {
    const theme = opts.tokenSelections![0]!['']!;
    visited.push(theme);
    if (theme === 'first') throw new CliError('First failed.', 3, 'FIRST');
    if (theme === 'second') throw new CliError('Second failed.', 2, 'SECOND');
    return [{ bytes: new TextEncoder().encode('<svg/>'), filename: 'out.svg' }];
  }), error => exitCodeFor(error) === 3);
  assert.deepEqual(visited, ['first', 'second', 'last']);
  assert.equal(await readFile(join(root, 'out-last.svg'), 'utf8'), '<svg/>');
});


test('ordinary --themes writes a later file after a hook fails in the first theme', async () => {
  resetOutput(); configureOutput({ quiet: true });
  const files: Record<string, string> = {
    'tool.json': JSON.stringify({ id: 'theme-probe', name: 'Theme probe', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
      render: { width: 20, height: 20, formats: ['svg'] }, inputs: [], hooks: { onInit: true } }),
    'template.html': '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><desc>{{choice}}</desc></svg>',
    'hooks.js': 'async function onInit() { const theme = (await host.tokens.snapshot()).selection.choices[""]; if (theme === "light") throw new Error("First theme failed."); return { choice: theme }; }',
  };
  await assert.rejects(runToolCli({ toolId: 'theme-probe', params: { themes: 'light,dark', 'no-provenance': '1', 'no-madewith': '1' },
    outputPath: join(root, 'ordinary.svg'), format: 'svg', fetchFile: async path => { const file = files[path.split('/').at(-1)!]; if (file === undefined) throw new Error('No fixture file.'); return file; },
  }), /First theme failed/);
  assert.match(await readFile(join(root, 'ordinary-dark.svg'), 'utf8'), /dark/);
});
