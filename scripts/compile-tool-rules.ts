#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Tool rule-table compiler.
 *
 * Run as: node scripts/compile-tool-rules.ts [--check]
 *
 * Tools ship self-contained hooks.js files with no runtime imports. A tool's
 * own rule table lives in `<tool>/rules.json`, referencing shared tables under
 * `community/_shared/rules/<name>.json`. This script compiles both into a
 * marked region of `<tool>/hooks.js`, on the same model as `sync:shared`:
 *
 *   // === lolly:rules - generated from community/<tool>/rules.json; edit rules.json and run node scripts/compile-tool-rules.ts ===
 *   var TOOL_RULES = ...;
 *   // === /lolly:rules ===
 *
 * `scripts/validate-catalog.ts` imports `verifyToolRules` from this module so
 * the compiler and the drift check share one parser and one emitter.
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHARED_RULES_DIR = join(ROOT, 'community', '_shared', 'rules');

const BEGIN_RE = /^\/\/ === lolly:rules(?: - (.*))? ===$/;
const END_RE = /^\/\/ === \/lolly:rules ===$/;

interface ToolRulesDoc {
  version: number;
  uses?: string[];
  kinds?: Record<string, unknown>;
  [key: string]: unknown;
}

interface ParsedRuleRegion {
  beginLine: number;
  endLine: number;
  content: string;
}

function parseRuleRegion(text: string, rel: string): ParsedRuleRegion | null {
  if (text.includes('\r')) {
    throw new Error(`${rel}: contains CRLF line endings - rule compilation only handles \\n files`);
  }
  const lines = text.split('\n');
  let beginLine = -1;
  let found: ParsedRuleRegion | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (/^\/\/ === \/?lolly:rules/.test(line) && !BEGIN_RE.test(line) && !END_RE.test(line)) {
      throw new Error(`${rel}:${i + 1}: malformed lolly:rules marker: "${line}"`);
    }
    if (BEGIN_RE.test(line)) {
      if (beginLine !== -1) throw new Error(`${rel}:${i + 1}: nested lolly:rules marker (open at line ${beginLine + 1})`);
      if (found) throw new Error(`${rel}:${i + 1}: duplicate lolly:rules region (first at line ${found.beginLine + 1})`);
      beginLine = i;
      continue;
    }
    if (END_RE.test(line)) {
      if (beginLine === -1) throw new Error(`${rel}:${i + 1}: end marker "/lolly:rules" without a matching begin`);
      found = {
        beginLine,
        endLine: i,
        content: lines.slice(beginLine + 1, i).join('\n'),
      };
      beginLine = -1;
    }
  }
  if (beginLine !== -1) {
    throw new Error(`${rel}: unterminated lolly:rules region (begin at line ${beginLine + 1})`);
  }
  return found;
}

export function loadSharedRuleTables(): Map<string, unknown> {
  const tables = new Map<string, unknown>();
  if (!existsSync(SHARED_RULES_DIR)) return tables;
  for (const file of readdirSync(SHARED_RULES_DIR).sort()) {
    if (!file.endsWith('.json')) continue;
    const name = file.slice(0, -'.json'.length);
    const abs = join(SHARED_RULES_DIR, file);
    const parsed = JSON.parse(readFileSync(abs, 'utf8'));
    tables.set(name, parsed);
  }
  return tables;
}

function listToolDirsWithRules(): string[] {
  const roots: string[] = [];
  const community = join(ROOT, 'community');
  if (existsSync(community)) roots.push(community);
  const brands = join(ROOT, 'brands');
  if (existsSync(brands)) {
    for (const brand of readdirSync(brands).sort()) {
      const toolsRoot = join(brands, brand, 'tools');
      if (existsSync(toolsRoot) && statSync(toolsRoot).isDirectory()) roots.push(toolsRoot);
    }
  }
  const dirs: string[] = [];
  for (const root of roots) {
    for (const entry of readdirSync(root).sort()) {
      if (entry.startsWith('.') || entry.startsWith('_') || entry === 'node_modules') continue;
      const dir = join(root, entry);
      if (!statSync(dir).isDirectory()) continue;
      if (existsSync(join(dir, 'rules.json'))) dirs.push(dir);
    }
  }
  return dirs;
}

export function compileRulesBlock(rulesAbs: string, shared: Map<string, unknown>): string {
  const rel = relative(ROOT, rulesAbs);
  const doc = JSON.parse(readFileSync(rulesAbs, 'utf8')) as ToolRulesDoc;
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    throw new Error(`${rel}: rules.json must be a JSON object`);
  }
  if (doc.version !== 1) {
    throw new Error(`${rel}: unsupported rules.json version "${String(doc.version)}" (expected 1)`);
  }
  const uses = Array.isArray(doc.uses) ? doc.uses : [];
  const sharedBundle: Record<string, unknown> = {};
  for (const name of uses) {
    if (typeof name !== 'string' || !shared.has(name)) {
      throw new Error(`${rel}: references unknown shared rule table "${String(name)}" in community/_shared/rules/`);
    }
    sharedBundle[name] = shared.get(name);
  }
  const compiled = {
    version: doc.version,
    uses,
    shared: sharedBundle,
    kinds: doc.kinds ?? {},
  };
  return `var TOOL_RULES = ${JSON.stringify(compiled, null, 2)};`;
}

/**
 * CI drift guard (used by scripts/validate-catalog.ts): every tool with
 * rules.json must have a matching compiled lolly:rules region in hooks.js.
 */
export function verifyToolRules(): string[] {
  const errors: string[] = [];
  let shared: Map<string, unknown>;
  try {
    shared = loadSharedRuleTables();
  } catch (e) {
    return [(e as Error).message];
  }
  for (const dir of listToolDirsWithRules()) {
    const rulesAbs = join(dir, 'rules.json');
    const hooksAbs = join(dir, 'hooks.js');
    const rulesRel = relative(ROOT, rulesAbs);
    const hooksRel = relative(ROOT, hooksAbs);
    if (!existsSync(hooksAbs)) {
      errors.push(`${rulesRel}: no hooks.js beside rules.json`);
      continue;
    }
    let expected: string;
    try {
      expected = compileRulesBlock(rulesAbs, shared);
    } catch (e) {
      errors.push((e as Error).message);
      continue;
    }
    let region: ParsedRuleRegion | null;
    try {
      region = parseRuleRegion(readFileSync(hooksAbs, 'utf8'), hooksRel);
    } catch (e) {
      errors.push((e as Error).message);
      continue;
    }
    if (!region) {
      errors.push(`${hooksRel}: missing lolly:rules marker region for ${rulesRel} - add markers and run \`node scripts/compile-tool-rules.ts\``);
      continue;
    }
    if (region.content !== expected) {
      errors.push(`${hooksRel}:${region.beginLine + 1}: compiled rules drifted from ${rulesRel} - run \`node scripts/compile-tool-rules.ts\``);
    }
  }
  return errors;
}

function run(checkOnly: boolean): void {
  if (checkOnly) {
    const errs = verifyToolRules();
    if (errs.length) {
      for (const e of errs) console.error(`✗ ${e}`);
      process.exit(1);
    }
    console.log('✓ tool rules in sync');
    return;
  }
  const shared = loadSharedRuleTables();
  const dirs = listToolDirsWithRules();
  let changed = 0;
  for (const dir of dirs) {
    const rulesAbs = join(dir, 'rules.json');
    const hooksAbs = join(dir, 'hooks.js');
    const rulesRel = relative(ROOT, rulesAbs);
    const hooksRel = relative(ROOT, hooksAbs);
    if (!existsSync(hooksAbs)) throw new Error(`${rulesRel}: no hooks.js beside rules.json`);
    const expected = compileRulesBlock(rulesAbs, shared);
    const text = readFileSync(hooksAbs, 'utf8');
    const region = parseRuleRegion(text, hooksRel);
    if (!region) {
      throw new Error(`${hooksRel}: missing lolly:rules marker region for ${rulesRel}`);
    }
    if (region.content === expected) continue;
    const lines = text.split('\n');
    lines.splice(region.beginLine + 1, region.endLine - region.beginLine - 1, ...expected.split('\n'));
    writeFileSync(hooksAbs, lines.join('\n'));
    changed++;
    console.log(`  ✎ ${hooksRel}`);
  }
  console.log(`✓ compile-tool-rules - ${dirs.length} tools, ${changed} rewritten${changed === 0 ? ' (already in sync)' : ''}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    run(process.argv.includes('--check'));
  } catch (e) {
    console.error(`✗ ${(e as Error).message}`);
    process.exit(1);
  }
}
