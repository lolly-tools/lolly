// SPDX-License-Identifier: MPL-2.0
/**
 * tool-effects - report ambient effects (clock, random, network, hostNet, storage,
 * dynamicCode) and realm-bound globals across mounted tools' hooks.js files.
 *
 *   node scripts/tool-effects.ts               # human-readable table
 *   node scripts/tool-effects.ts --json        # machine-readable summary
 *   node scripts/tool-effects.ts --impure-only # list only tools with effects or realm globals
 *   node scripts/tool-effects.ts --pure-only   # list only statically pure tools
 *   node scripts/tool-effects.ts --roots community,brands/lolly-start/tools,brands/lolly-demo/tools
 *
 * Read-only static report. Uses the same text analyser as packages/node-shell/src/
 * tool-source-checks.ts, so comments and string literals are ignored. Pair with
 * scripts/tool-isolation.ts (which verifies Worker parity by rendering) and
 * scripts/tool-requires.ts (which maintains manifest `requires`).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { analyseEffects, type EffectCategory } from '../packages/node-shell/src/tool-source-checks.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_ROOTS = ['community', 'brands/suse/tools', 'brands/lolly-start/tools', 'brands/lolly-demo/tools'];

export interface ToolEffectRow {
  id: string;
  root: string;
  hasHooks: boolean;
  isolate: boolean;
  pureStatic: boolean;
  categories: EffectCategory[];
  realmBound: string[];
  effects: { category: EffectCategory; name: string; line: number }[];
}

function toolDirs(root: string): string[] {
  const abs = resolve(ROOT, root);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .sort()
    .filter((d) => !d.startsWith('_') && !d.startsWith('.') && statSync(join(abs, d)).isDirectory() && existsSync(join(abs, d, 'tool.json')))
    .map((d) => join(abs, d));
}

export function scanToolEffects(roots: readonly string[] = DEFAULT_ROOTS): ToolEffectRow[] {
  const rows: ToolEffectRow[] = [];
  for (const root of roots) {
    for (const dir of toolDirs(root)) {
      const manifest = JSON.parse(readFileSync(join(dir, 'tool.json'), 'utf8')) as { id: string; hooks?: unknown; isolate?: boolean };
      const hooksPath = join(dir, 'hooks.js');
      const hasHooks = existsSync(hooksPath);
      const analysis = analyseEffects(hasHooks ? readFileSync(hooksPath, 'utf8') : '');
      rows.push({
        id: manifest.id,
        root,
        hasHooks,
        isolate: manifest.isolate === true,
        pureStatic: analysis.pureStatic,
        categories: analysis.categories,
        realmBound: analysis.realmBound.map((hit) => hit.name),
        effects: analysis.effects,
      });
    }
  }
  return rows.sort((a, b) => a.id.localeCompare(b.id) || a.root.localeCompare(b.root));
}

export function run(argv = process.argv.slice(2)): number {
  const asJson = argv.includes('--json');
  const pureOnly = argv.includes('--pure-only');
  const impureOnly = argv.includes('--impure-only');
  const rootsFlag = argv.find((a) => a === '--roots' || a.startsWith('--roots='));
  const rootsValue = rootsFlag?.includes('=')
    ? rootsFlag.slice('--roots='.length)
    : rootsFlag
      ? argv[argv.indexOf(rootsFlag) + 1]
      : undefined;
  const roots = rootsValue ? rootsValue.split(',').filter(Boolean) : DEFAULT_ROOTS;

  const allRows = scanToolEffects(roots);
  const rows = allRows.filter((row) => (pureOnly ? row.pureStatic : impureOnly ? !row.pureStatic : true));
  const counts: Record<string, number> = {};
  for (const row of allRows) {
    for (const cat of row.categories) counts[cat] = (counts[cat] ?? 0) + 1;
    if (row.realmBound.length > 0) counts.realm = (counts.realm ?? 0) + 1;
  }

  if (asJson) {
    console.log(JSON.stringify({
      roots,
      total: allRows.length,
      pureStatic: allRows.filter((r) => r.pureStatic).length,
      withEffectsOrRealm: allRows.filter((r) => !r.pureStatic).length,
      counts,
      tools: rows,
    }, null, 2));
    return 0;
  }

  for (const row of rows) {
    const tags = [
      ...row.categories,
      ...(row.realmBound.length > 0 ? [`realm(${row.realmBound.join(',')})`] : []),
    ];
    const verdict = row.pureStatic ? 'pure' : tags.join(' ');
    console.log(`${row.id.padEnd(26)} isolate=${String(row.isolate).padEnd(5)} ${verdict}`);
  }
  const pureCount = allRows.filter((r) => r.pureStatic).length;
  console.log(`\n${allRows.length} tool(s) scanned: ${pureCount} pureStatic, ${allRows.length - pureCount} with effects or realm globals`);
  const summary = Object.entries(counts).sort().map(([k, v]) => `${k}=${v}`).join(' ');
  if (summary) console.log(`breakdown: ${summary}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(run());
}
