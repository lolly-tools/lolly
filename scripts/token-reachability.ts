// SPDX-License-Identifier: MPL-2.0
/**
 * token-reachability - static read of which design tokens each mounted tool
 * references, so a single token edit can report the exact affected tools
 * instead of assuming every gallery cover retired at once.
 *
 *   node scripts/token-reachability.ts                        # summary across mounted tools
 *   node scripts/token-reachability.ts --changed=color.brand  # blast radius for one token path
 *   node scripts/token-reachability.ts --json
 *
 * Conservative (fail-closed): tools whose hooks call `host.tokens.*` dynamically
 * (with a variable rather than a string literal) are flagged `dynamic` so a
 * caller never treats them as provably unaffected.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_ROOTS = ['community', 'brands/lolly-start/tools', 'brands/lolly-demo/tools', 'brands/suse/tools'];

export interface ToolTokenRefs {
  id: string;
  root: string;
  tokens: string[];
  cssVars: string[];
  dynamic: boolean;
}

export interface TokenReachabilityReport {
  total: number;
  scoped: number;
  dynamic: number;
  changed?: string;
  affected?: string[];
  manualCheck?: string[];
  unaffected?: string[];
  tools: ToolTokenRefs[];
}

const DTCG_REF_RE = /\{([a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+)\}/gi;
const CSS_VAR_RE = /var\(\s*(--[a-z][a-z0-9-]*)/gi;
const LITERAL_TOKEN_CALL_RE = /host\.tokens\.(?:get|resolve)\(\s*['"]([a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+)['"]/gi;
const ANY_TOKEN_CALL_RE = /\bhost\.tokens\.(?:get|resolve|all|list|theme|resolveTheme)\s*\(/g;

export function extractToolTokenRefs(id: string, root: string, files: Record<string, string>): ToolTokenRefs {
  const tokens = new Set<string>();
  const cssVars = new Set<string>();
  let dynamic = false;

  for (const [name, content] of Object.entries(files)) {
    for (const m of content.matchAll(DTCG_REF_RE)) tokens.add(m[1]!.toLowerCase());
    for (const m of content.matchAll(CSS_VAR_RE)) cssVars.add(m[1]!.toLowerCase());
    if (name.endsWith('.js')) {
      const literalCount = [...content.matchAll(LITERAL_TOKEN_CALL_RE)].map((m) => {
        tokens.add(m[1]!.toLowerCase());
        return m[0];
      }).length;
      const totalCalls = [...content.matchAll(ANY_TOKEN_CALL_RE)].length;
      if (totalCalls > literalCount) dynamic = true;
    }
  }

  return {
    id,
    root,
    tokens: [...tokens].sort(),
    cssVars: [...cssVars].sort(),
    dynamic,
  };
}

function scanTools(roots: readonly string[]): ToolTokenRefs[] {
  const out: ToolTokenRefs[] = [];
  for (const root of roots) {
    const abs = resolve(ROOT, root);
    if (!existsSync(abs)) continue;
    for (const entry of readdirSync(abs).sort()) {
      if (entry.startsWith('_') || entry.startsWith('.')) continue;
      const dir = join(abs, entry);
      if (!statSync(dir).isDirectory() || !existsSync(join(dir, 'tool.json'))) continue;
      const manifest = JSON.parse(readFileSync(join(dir, 'tool.json'), 'utf8')) as { id: string };
      const files: Record<string, string> = {};
      for (const name of ['tool.json', 'template.html', 'styles.css', 'hooks.js']) {
        const p = join(dir, name);
        if (existsSync(p)) files[name] = readFileSync(p, 'utf8');
      }
      out.push(extractToolTokenRefs(manifest.id, root, files));
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id) || a.root.localeCompare(b.root));
}

export function buildReachabilityReport(tools: readonly ToolTokenRefs[], changed?: string): TokenReachabilityReport {
  const scoped = tools.filter((t) => !t.dynamic).length;
  const dynamic = tools.length - scoped;
  const base: TokenReachabilityReport = { total: tools.length, scoped, dynamic, tools: [...tools] };
  if (!changed) return base;

  const needle = changed.trim().toLowerCase();
  const affected: string[] = [];
  const manualCheck: string[] = [];
  const unaffected: string[] = [];
  for (const t of tools) {
    const hit = t.tokens.some((tok) => tok === needle || tok.startsWith(`${needle}.`))
      || t.cssVars.some((v) => v === needle || v.startsWith(`${needle}-`));
    if (hit) affected.push(t.id);
    else if (t.dynamic) manualCheck.push(t.id);
    else unaffected.push(t.id);
  }
  return { ...base, changed: needle, affected, manualCheck, unaffected };
}

export function run(argv = process.argv.slice(2)): number {
  const asJson = argv.includes('--json');
  const changedFlag = argv.find((a) => a.startsWith('--changed='));
  const changed = changedFlag ? changedFlag.slice('--changed='.length) : undefined;
  const report = buildReachabilityReport(scanTools(DEFAULT_ROOTS), changed);

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return 0;
  }
  if (changed) {
    console.log(`token "${report.changed}": ${report.affected!.length} affected, ${report.manualCheck!.length} dynamic (check manually), ${report.unaffected!.length} unaffected`);
    if (report.affected!.length > 0) console.log(`  affected: ${report.affected!.join(', ')}`);
  } else {
    console.log(`${report.total} tool(s): ${report.scoped} statically scoped, ${report.dynamic} dynamic host.tokens`);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(run());
}
