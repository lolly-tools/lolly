// SPDX-License-Identifier: MPL-2.0
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';
import { loadSharedRegions } from './sync-shared-hooks.ts';

function extractRegions(source: string): Map<string, string> {
  const regions = new Map<string, string>();
  const lines = source.split('\n');
  let open: { name: string; start: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const begin = /^\/\/ === lolly:design-renderer (\S+)(?: - .*)? ===$/.exec(line);
    if (begin) {
      open = { name: begin[1]!, start: i + 1 };
      continue;
    }
    const end = /^\/\/ === \/lolly:design-renderer (\S+) ===$/.exec(line);
    if (end && open && end[1] === open.name) {
      regions.set(open.name, lines.slice(open.start, i).join('\n'));
      open = null;
    }
  }
  return regions;
}

const sharedRegions = loadSharedRegions();
const hooksSource = await readFile('community/design/hooks.js', 'utf8');
const localRegions = extractRegions(hooksSource);
const order = JSON.parse(await readFile(new URL('./data/design-renderer-regions.json', import.meta.url), 'utf8')) as string[];
const renderer = order.map(name => {
  const content = localRegions.get(name) ?? sharedRegions.get(name)?.content;
  if (content === undefined) throw new Error(`Missing Design renderer region: ${name}`);
  return content;
}).join('\n\n');
const compiled = await build({
  entryPoints: ['packages/core/src/design-tool-v1.ts'], bundle: true, write: false,
  format: 'iife', globalName: 'LollyDesignRules', platform: 'neutral', target: 'es2022',
  minify: true, legalComments: 'none',
});
const source = `${compiled.outputFiles[0]!.text}\n${renderer}\n`;
const path = 'community/design/assets/rules-renderer.js';
if (process.argv.includes('--check')) {
  if (await readFile(path, 'utf8').catch(() => '') !== source) throw new Error('Run node scripts/build-design-tool-renderer.ts to refresh the shared renderer.');
} else {
  await mkdir('community/design/assets', { recursive: true });
  await writeFile(path, source);
}
