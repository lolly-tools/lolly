#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Generate the data-derived tables inside the `skills/lolly/` agent skill, then
 * mirror the whole skill to `.claude/skills/lolly/` so Claude Code loads it from
 * any checkout, and to the Claude plugin at `integrations/claude/lolly/`.
 *
 * The tables are built from the PUBLIC catalog and the public tool manifests, on
 * purpose: `brands/lolly-start/catalog/tools/index.json` (not `catalogFile()`,
 * which answers for whatever profile is active) and `community/<id>/tool.json`
 * (not `toolFile()`). A maintainer with the SUSE profile mounted
 * therefore still generates the same public skill, and the skill stays true on a
 * clone that has no private pack.
 *
 * Only the marked blocks are rewritten - `<!-- GEN:name -->` … `<!-- /GEN:name -->`.
 * The prose around them is hand-written and left alone. `tests/agent-skill.test.ts`
 * runs this in --check mode and fails on any drift.
 *
 * The Diagrams tool skill (`community/diagram-builder/skill/workflow.md`) is filled
 * from `reference/diagrams.md` here too, before the public tool skills are built,
 * so the tool's guidance and the overall reference come from one source
 * (`scripts/lib/diagram-skill.ts`).
 *
 * Usage:
 *   node scripts/gen-agent-skill.ts            write the blocks + mirror
 *   node scripts/gen-agent-skill.ts --check    exit 1 if anything would change
 */
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  rmSync,
  existsSync,
  statSync,
} from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePublicToolSkills } from './lib/tool-skills.ts';
import { diagramBlocks, sharedBlocks, workflowBlocks, type DiagramManifest } from './lib/diagram-skill.ts';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const skillDir = resolve(repoRoot, 'skills', 'lolly');
const mirrorDir = resolve(repoRoot, '.claude', 'skills', 'lolly');
const integrationSkillDirs = [
  resolve(repoRoot, 'integrations', 'claude', 'lolly', 'skills', 'lolly'),
  resolve(repoRoot, 'integrations', 'gemini', 'lolly', 'skills', 'lolly'),
  resolve(repoRoot, 'integrations', 'codex', 'lolly', 'skills', 'lolly'),
  resolve(repoRoot, 'integrations', 'copilot', 'lolly', 'skills', 'lolly'),
];
const versionedManifests = [
  resolve(repoRoot, 'services', 'mcp', 'server.json'),
  resolve(repoRoot, 'integrations', 'chatgpt', '.codex-plugin', 'plugin.json'),
  resolve(repoRoot, 'integrations', 'claude', 'lolly', '.claude-plugin', 'plugin.json'),
  resolve(repoRoot, 'integrations', 'gemini', 'lolly', 'gemini-extension.json'),
  resolve(repoRoot, 'integrations', 'codex', 'lolly', 'plugin.json'),
  resolve(repoRoot, 'integrations', 'copilot', 'lolly', 'manifest.json'),
];
const mcpPackageJson = resolve(repoRoot, 'services', 'mcp', 'package.json');
const publicCatalog = resolve(repoRoot, 'brands', 'lolly-start', 'catalog', 'tools', 'index.json');
const communityDir = resolve(repoRoot, 'community');

const check = process.argv.includes('--check');

// ── Types (only the fields we read) ─────────────────────────────────────────
interface CatalogTool {
  id: string;
  name: string;
  category?: string;
  status?: string;
  description?: string;
  formats?: string[];
  requires?: string[];
  capabilities?: string[];
  listed?: boolean;
}
interface ManifestInput {
  id: string;
  urlKey?: string;
  type: string;
  default?: unknown;
  label?: string;
  section?: string;
  options?: { value: string; label?: string }[];
  fields?: ManifestInput[];
}
interface Manifest {
  id: string;
  inputs: ManifestInput[];
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf-8')) as T;
}

// ── Cell helpers ────────────────────────────────────────────────────────────
/** Escape a value for one markdown table cell: no pipes, no newlines. */
function cell(value: string): string {
  return value.replace(/\r?\n+/g, ' ').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

/** First sentence of a description, capped, for the tool table's Purpose column. */
function purpose(desc: string | undefined): string {
  if (!desc) return '';
  const flat = desc.replace(/\r?\n+/g, ' ').trim();
  const stop = flat.search(/\.(\s|$)/);
  const first = stop >= 0 ? flat.slice(0, stop + 1) : flat;
  return first.length > 120 ? `${first.slice(0, 117).trimEnd()}…` : first;
}

/** Render a default value for the input tables. */
function defaultCell(value: unknown): string {
  if (value === undefined) return '-';
  if (value === null) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (value === '') return '`""`';
    const flat = value.replace(/\r?\n+/g, '\\n');
    return `\`${flat.length > 32 ? `${flat.slice(0, 31)}…` : flat}\``;
  }
  if (Array.isArray(value)) return value.length ? '`[…]`' : '`[]`';
  return '`{…}`';
}

const list = (xs: string[] | undefined) => (xs?.length ? xs.join(', ') : '-');

// ── Generated blocks ────────────────────────────────────────────────────────
function toolTable(tools: CatalogTool[]): string {
  const head =
    '| ID | Name | Category | Formats | Requires | Capabilities | Purpose |\n' +
    '|---|---|---|---|---|---|---|';
  const rows = tools.map(
    (t) =>
      `| \`${t.id}\` | ${cell(t.name)} | ${t.category ?? '-'} | ${cell(list(t.formats))} | ` +
      `${cell(list(t.requires))} | ${cell(list(t.capabilities))} | ${cell(purpose(t.description))} |`
  );
  return [head, ...rows].join('\n');
}

function inputTable(inputs: ManifestInput[], opts: { section?: boolean; choices?: boolean } = {}): string {
  const withSection = opts.section ?? inputs.some((i) => i.section);
  const cols = withSection
    ? ['ID', 'Alias', 'Type', 'Default', 'Section', 'What it does']
    : ['ID', 'Alias', 'Type', 'Default', 'What it does'];
  if (opts.choices) cols.push('Allowed values');
  const head = `| ${cols.join(' | ')} |\n|${cols.map(() => '---').join('|')}|`;
  const rows = inputs.map((i) => {
    const base = [
      `\`${i.id}\``,
      i.urlKey ? `\`${i.urlKey}\`` : '-',
      i.type,
      defaultCell(i.default),
    ];
    if (withSection) base.push(i.section ? cell(i.section) : '-');
    base.push(cell(i.label ?? ''));
    if (opts.choices) base.push(i.options?.map((o) => `\`${cell(JSON.stringify(o.value))}\``).join(', ') || '-');
    return `| ${base.join(' | ')} |`;
  });
  return [head, ...rows].join('\n');
}

// ── Marker replacement ──────────────────────────────────────────────────────
function replaceBlock(text: string, name: string, body: string): string {
  const open = `<!-- GEN:${name} -->`;
  const close = `<!-- /GEN:${name} -->`;
  const start = text.indexOf(open);
  const end = text.indexOf(close);
  if (start < 0 || end < 0 || end < start) {
    throw new Error(`gen-agent-skill: markers for "${name}" not found (open@${start} close@${end})`);
  }
  return `${text.slice(0, start + open.length)}\n${body}\n${text.slice(end)}`;
}

/** Apply every (block-name → body) edit to one skill file. Returns new text. */
function applyBlocks(file: string, blocks: Record<string, string>): string {
  let text = readFileSync(file, 'utf-8');
  for (const [name, body] of Object.entries(blocks)) text = replaceBlock(text, name, body);
  return text;
}

// ── Mirror ──────────────────────────────────────────────────────────────────
function walk(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    if (statSync(abs).isDirectory()) out.push(...walk(abs, base));
    else out.push(relative(base, abs));
  }
  return out;
}

// ── Main ────────────────────────────────────────────────────────────────────
const catalog = readJson<{ tools: CatalogTool[] }>(publicCatalog);
const tools = catalog.tools.slice().sort((a, b) => a.id.localeCompare(b.id));
const mainTools = tools.filter((t) => t.category !== 'utility');
const utilTools = tools.filter((t) => t.category === 'utility');

function manifest(id: string): Manifest {
  return readJson<Manifest>(resolve(communityDir, id, 'tool.json'));
}
const chart = manifest('chart');
const design = manifest('design');
const deck = manifest('deck-studio');
const diagram = readJson<DiagramManifest>(resolve(communityDir, 'diagram-builder', 'tool.json'));
const designBoxes = design.inputs.find((i) => i.id === 'boxes');
const deckBlock = deck.inputs.find((i) => i.id === 'deck');
if (!designBoxes?.fields) throw new Error('gen-agent-skill: design boxes block/fields not found');
if (!deckBlock?.fields) throw new Error('gen-agent-skill: deck-studio deck block/fields not found');

// (file relative to skillDir) → { block name → generated body }
const edits: Record<string, Record<string, string>> = {
  'reference/tools.md': {
    'tools-main': toolTable(mainTools),
    'tools-utilities': toolTable(utilTools),
  },
  'reference/chart.md': {
    'chart-inputs': inputTable(chart.inputs, { section: true }),
  },
  'reference/design.md': {
    'design-inputs': inputTable(design.inputs.filter((i) => i.id !== 'boxes'), { choices: true }),
    'design-boxes': inputTable(designBoxes.fields, { choices: true }),
  },
  'reference/deck.md': {
    'deck-inputs': inputTable(deck.inputs.filter((i) => i.id !== 'deck')),
    'deck-block': inputTable(deckBlock.fields),
  },
  'reference/diagrams.md': diagramBlocks(diagram),
};

let drift = false;
const report: string[] = [];

// 1) Rewrite the marked blocks in the source skill files.
const generated: Record<string, string> = {};
for (const [rel, blocks] of Object.entries(edits)) {
  const file = resolve(skillDir, rel);
  const next = applyBlocks(file, blocks);
  generated[rel] = next;
  const prev = readFileSync(file, 'utf-8');
  if (next !== prev) {
    drift = true;
    report.push(`  generated blocks differ: skills/lolly/${rel}`);
    if (!check) writeFileSync(file, next, 'utf-8');
  }
}

// 1b) The Diagrams tool skill's workflow takes its tables and shared prose from
// reference/diagrams.md. It is written before the public tool skills are built below.
{
  const file = resolve(communityDir, 'diagram-builder', 'skill', 'workflow.md');
  const prev = readFileSync(file, 'utf-8');
  const shared = sharedBlocks(generated['reference/diagrams.md']!);
  const next = applyBlocks(file, workflowBlocks(prev, edits['reference/diagrams.md']!, shared));
  if (next !== prev) {
    drift = true;
    report.push('  generated blocks differ: community/diagram-builder/skill/workflow.md');
    if (!check) writeFileSync(file, next, 'utf-8');
  }
}

// 2) Mirror skills/lolly, byte-for-byte, to .claude/skills/lolly (so Claude Code
//    loads the skill from any checkout) and to every packaged integration folder
//    (claude, gemini, codex, copilot). Packaged integrations leave out evals/,
//    which only this repository's tests read.
const sourceFiles = walk(skillDir).sort();
const packagedSkillFiles = sourceFiles.filter((rel) => !rel.startsWith('evals/'));
const mirrors = [
  { dir: mirrorDir, files: sourceFiles },
  ...integrationSkillDirs.map((dir) => ({ dir, files: packagedSkillFiles })),
];
for (const mirror of mirrors) {
  const label = relative(repoRoot, mirror.dir);
  for (const rel of mirror.files) {
    const src = readFileSync(resolve(skillDir, rel), 'utf-8');
    const dstPath = resolve(mirror.dir, rel);
    const dst = existsSync(dstPath) ? readFileSync(dstPath, 'utf-8') : null;
    if (dst !== src) {
      drift = true;
      report.push(`  mirror out of date: ${label}/${rel}`);
      if (!check) {
        mkdirSync(resolve(dstPath, '..'), { recursive: true });
        writeFileSync(dstPath, src, 'utf-8');
      }
    }
  }
  // Remove any mirror file whose source is gone.
  if (existsSync(mirror.dir)) {
    const sourceSet = new Set(mirror.files);
    for (const rel of walk(mirror.dir)) {
      if (!sourceSet.has(rel)) {
        drift = true;
        report.push(`  stale mirror file: ${label}/${rel}`);
        if (!check) rmSync(resolve(mirror.dir, rel));
      }
    }
  }
}

// 3) Sync the release version from services/mcp/package.json into every
//    integration manifest and services/mcp/server.json.
const releaseVersion = readJson<{ version: string }>(mcpPackageJson).version;
if (!releaseVersion || typeof releaseVersion !== 'string') {
  throw new Error('gen-agent-skill: services/mcp/package.json has no version string');
}
for (const manifestPath of versionedManifests) {
  const label = relative(repoRoot, manifestPath);
  if (!existsSync(manifestPath)) {
    throw new Error(`gen-agent-skill: missing versioned manifest ${label}`);
  }
  const raw = readFileSync(manifestPath, 'utf-8');
  const parsed = JSON.parse(raw) as { version?: string };
  if (parsed.version !== releaseVersion) {
    drift = true;
    report.push(`  version out of date: ${label} (${parsed.version ?? 'missing'} != ${releaseVersion})`);
    if (!check) {
      const next = raw.replace(/^(\s*"version"\s*:\s*")([^"]*)(")/m, `$1${releaseVersion}$3`);
      const verified = JSON.parse(next) as { version?: string };
      if (verified.version !== releaseVersion) {
        throw new Error(`gen-agent-skill: could not update top-level version field in ${label}`);
      }
      writeFileSync(manifestPath, next, 'utf-8');
    }
  }
}

const toolSkillDrift = await generatePublicToolSkills(repoRoot, check);
if (toolSkillDrift.length) { drift = true; report.push(...toolSkillDrift); }

if (check && drift) {
  console.error('✗ agent skill is out of date. Run: node scripts/gen-agent-skill.ts');
  for (const line of report) console.error(line);
  process.exit(1);
}
if (!check) {
  console.log(
    drift
      ? `✓ agent skill regenerated (${report.length} file(s) updated)`
      : '✓ agent skill already up to date'
  );
}
