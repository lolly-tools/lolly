// SPDX-License-Identifier: MPL-2.0
/**
 * Reproducible local benchmark measuring byte and token counts for:
 *   1. Real SKILL.md files in this repository
 *   2. Real MCP `tools/list` JSON-RPC payload dispatched from services/mcp/src/server.ts
 *   3. Typed Lolly MCP / CSV payloads vs deterministic raw XML/SVG fixtures across 3 tasks:
 *        - 12-slide rebranded PPTX deck
 *        - 50-row campaign social card batch
 *        - Multi-series chart (initial + 5 updates)
 *
 * Default tokenizer (zero npm dependencies, fully deterministic):
 *   `lolly-regex-v1`: splits input into contractions, word runs (chunked every 4 chars
 *   beyond 4 characters to reflect BPE subword merging), 1-3 digit runs, punctuation/XML
 *   tokens, whitespace runs, and UTF-8 multibyte segments.
 *
 * Optional exact BPE mode (matches scripts/count-card-tokens.mjs):
 *   dir=$(mktemp -d)
 *   npm install --prefix "$dir" --ignore-scripts gpt-tokenizer@4.1.2
 *   NODE_PATH="$dir/node_modules" node scripts/benchmark-mcp-tokens.ts --tokenizer=o200k_base --stdout
 *
 * Usage:
 *   node scripts/benchmark-mcp-tokens.ts          # write benchmarks/mcp-tokens.{json,md}
 *   node scripts/benchmark-mcp-tokens.ts --check  # exit 1 if outputs drift
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'benchmarks');
const OUT_JSON = path.join(OUT_DIR, 'mcp-tokens.json');
const OUT_MD = path.join(OUT_DIR, 'mcp-tokens.md');

interface CountMetrics {
  bytes: number;
  chars: number;
  lines: number;
  tokens: number;
}

interface NamedMetric extends CountMetrics {
  id: string;
  path?: string;
  note?: string;
}

interface TokenizerInfo {
  id: string;
  exactBpe: boolean;
  description: string;
  optionalExactCommand: string;
}

const OPTIONAL_EXACT_CMD =
  'dir=$(mktemp -d) && npm install --prefix "$dir" --ignore-scripts gpt-tokenizer@4.1.2 && NODE_PATH="$dir/node_modules" node scripts/benchmark-mcp-tokens.ts --tokenizer=o200k_base --stdout';

/**
 * Deterministic offline token estimator (`lolly-regex-v1`).
 * Never claims exact parity with a model vendor BPE; always paired with exact byte counts
 * and calibrated against the pinned o200k_base 10-city example from docs/collaborating-with-agents.md.
 */
export function estimateTokensLollyRegexV1(text: string): number {
  if (!text) return 0;
  const pattern =
    /'(?:[sSdDmM]|ll|ve|re|t)|[A-Za-z]+|[0-9]{1,3}|[^\sA-Za-z0-9]+|\n+|[ \t]+|\r+/g;
  let tokens = 0;
  for (const match of text.matchAll(pattern)) {
    const seg = match[0];
    if (/^[ \t]+$/.test(seg)) {
      // Single spaces commonly merge into the next token in BPE; count runs > 2 chars.
      if (seg.length > 2) tokens += Math.ceil((seg.length - 1) / 4);
      continue;
    }
    if (/^\n+$/.test(seg)) {
      tokens += Math.ceil(seg.length / 2);
      continue;
    }
    if (/^[A-Za-z]+$/.test(seg)) {
      tokens += seg.length <= 5 ? 1 : Math.ceil(seg.length / 4);
      continue;
    }
    if (/^[0-9]+$/.test(seg)) {
      tokens += 1;
      continue;
    }
    if (/^[^\sA-Za-z0-9]+$/.test(seg)) {
      const byteLen = Buffer.byteLength(seg, 'utf8');
      if (byteLen > seg.length) {
        // Non-ASCII / multibyte UTF-8 text splits roughly per 1.5 bytes.
        tokens += Math.ceil(byteLen / 1.5);
      } else {
        // Structural XML/JSON punctuation sequences like `"><` or `": "` typically chunk at ~2 chars.
        tokens += Math.ceil(seg.length / 2);
      }
      continue;
    }
    tokens += 1;
  }
  return tokens;
}

function loadTokenizer(mode: string): { info: TokenizerInfo; count: (text: string) => number } {
  if (mode === 'o200k_base') {
    const req = createRequire(import.meta.url);
    const { encode } = req('gpt-tokenizer/encoding/o200k_base') as {
      encode: (input: string) => number[];
    };
    return {
      info: {
        id: 'o200k_base',
        exactBpe: true,
        description: 'Exact BPE count via gpt-tokenizer/encoding/o200k_base (same encoding as scripts/count-card-tokens.mjs).',
        optionalExactCommand: OPTIONAL_EXACT_CMD,
      },
      count: (text: string) => encode(text).length,
    };
  }
  return {
    info: {
      id: 'lolly-regex-v1',
      exactBpe: false,
      description:
        'Deterministic zero-dependency regex estimator (no npm install required). Calibrated against the pinned o200k_base 10-city example in docs/collaborating-with-agents.md. Exact byte counts are reported alongside every token figure.',
      optionalExactCommand: OPTIONAL_EXACT_CMD,
    },
    count: estimateTokensLollyRegexV1,
  };
}

function measureText(text: string, countTokens: (t: string) => number): CountMetrics {
  return {
    bytes: Buffer.byteLength(text, 'utf8'),
    chars: text.length,
    lines: text ? text.split('\n').length : 0,
    tokens: countTokens(text),
  };
}

function measureFile(relPath: string, countTokens: (t: string) => number): NamedMetric {
  const abs = path.join(ROOT, relPath);
  const content = readFileSync(abs, 'utf8');
  return { id: relPath, path: relPath, ...measureText(content, countTokens) };
}

function registerWorktreeWorkspaceHooks() {
  const corePkg = JSON.parse(readFileSync(path.join(ROOT, 'packages/core/package.json'), 'utf8'));
  const engPkg = JSON.parse(readFileSync(path.join(ROOT, 'engine/package.json'), 'utf8'));
  const nsPkg = JSON.parse(readFileSync(path.join(ROOT, 'packages/node-shell/package.json'), 'utf8'));

  const mapPkg = (spec: string, name: string, dir: string, pkg: { main?: string; exports?: Record<string, string> }) => {
    if (spec === name && pkg.main) return path.join(ROOT, dir, pkg.main);
    if (spec.startsWith(`${name}/`)) {
      const sub = `./${spec.slice(name.length + 1)}`;
      const exp = pkg.exports?.[sub];
      if (typeof exp === 'string') return path.join(ROOT, dir, exp);
    }
    return null;
  };

  registerHooks({
    resolve(specifier, context, nextResolve) {
      const mapped =
        mapPkg(specifier, '@lolly/engine', 'engine', engPkg) ||
        mapPkg(specifier, '@lolly-tools/core', 'packages/core', corePkg) ||
        mapPkg(specifier, '@lolly-tools/node-shell', 'packages/node-shell', nsPkg);
      if (mapped) return { url: pathToFileURL(mapped).href, shortCircuit: true };
      return nextResolve(specifier, context);
    },
  });
}

async function measureMcpToolsList(countTokens: (t: string) => number) {
  registerWorktreeWorkspaceHooks();
  const { dispatch } = (await import(pathToFileURL(path.join(ROOT, 'services/mcp/src/server.ts')).href)) as {
    dispatch: (req: { jsonrpc: '2.0'; id: number; method: string }) => Promise<{ result: { tools: Array<{ name: string }> } }>;
  };
  const response = await dispatch({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tools = response.result.tools;
  const fullPayload = JSON.stringify(response.result);
  const fullMetrics = measureText(fullPayload, countTokens);

  const byTool = tools
    .map((tool) => {
      const raw = JSON.stringify(tool);
      return { name: tool.name, ...measureText(raw, countTokens) };
    })
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));

  const pickSubset = (id: string, names: string[], note: string) => {
    const selected = tools.filter((t) => names.includes(t.name));
    const json = JSON.stringify({ tools: selected });
    return { id, toolNames: names, note, ...measureText(json, countTokens) };
  };

  return {
    source: 'services/mcp/src/server.ts dispatch({ method: "tools/list" })',
    toolCount: tools.length,
    fullPayload: fullMetrics,
    subsets: [
      pickSubset('work-chat-single', ['lolly_chat_edit'], 'Single-tool draft editor exposed on workChat invitations'),
      pickSubset(
        'minimal-render-loop',
        ['lolly_list_tools', 'lolly_describe_tool', 'lolly_render'],
        'Core discover, describe and render trio',
      ),
      pickSubset(
        'deck-rebrand-pair',
        ['lolly_rebrand', 'lolly_check'],
        'Deck renovation plus verification gate',
      ),
      pickSubset(
        'deck-compose-pair',
        ['lolly_compose', 'lolly_check'],
        'Slide master composition plus verification gate',
      ),
      pickSubset(
        'batch-bom-pair',
        ['lolly_bom', 'lolly_check'],
        'Campaign BOM batch runner plus verification gate',
      ),
    ],
    tools: byTool,
  };
}

function measureToolSkillsAggregate(countTokens: (t: string) => number) {
  const dir = path.join(ROOT, 'skills/tools');
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join('skills/tools', d.name, 'SKILL.md'))
    .filter((rel) => existsSync(path.join(ROOT, rel)))
    .sort();
  const measured = entries.map((rel) => measureFile(rel, countTokens));
  const sortedByTokens = [...measured].sort((a, b) => a.tokens - b.tokens);
  const totalBytes = measured.reduce((sum, item) => sum + item.bytes, 0);
  const totalTokens = measured.reduce((sum, item) => sum + item.tokens, 0);
  const mid = Math.floor(sortedByTokens.length / 2);
  const medianTokens =
    sortedByTokens.length % 2 === 0
      ? Math.round((sortedByTokens[mid - 1]!.tokens + sortedByTokens[mid]!.tokens) / 2)
      : sortedByTokens[mid]!.tokens;
  return {
    count: measured.length,
    totalBytes,
    totalTokens,
    meanTokens: Math.round(totalTokens / measured.length),
    medianTokens,
    min: sortedByTokens[0]!,
    max: sortedByTokens[sortedByTokens.length - 1]!,
  };
}

function measureReferenceCalibration(countTokens: (t: string) => number) {
  const guide = readFileSync(path.join(ROOT, 'docs/collaborating-with-agents.md'), 'utf8');
  const svg = guide.match(/^<svg [^\n]*>Meet us in Leeds<\/text><\/svg>$/m)?.[0];
  if (!svg) throw new Error('Missing Leeds SVG example in docs/collaborating-with-agents.md');
  const headline = 'Meet us in Leeds';
  const cities = ['Leeds', 'London', 'York', 'Manchester', 'Liverpool', 'Bristol', 'Birmingham', 'Cardiff', 'Glasgow', 'Edinburgh'];
  const svgTotal = cities.reduce((sum, city) => sum + countTokens(svg.replace('Leeds', city)), 0);
  const headlineTotal = cities.reduce((sum, city) => sum + countTokens(`Meet us in ${city}`), 0);
  return {
    source: 'docs/collaborating-with-agents.md (scripts/count-card-tokens.mjs)',
    pinnedO200kBasePerCard: { svg: 72, headline: 4, saved: 68 },
    pinnedO200kBaseTenCards: { svg: 720, headline: 40, saved: 680 },
    measuredPerCard: {
      svg: countTokens(svg),
      headline: countTokens(headline),
      saved: countTokens(svg) - countTokens(headline),
    },
    measuredTenCards: {
      svg: svgTotal,
      headline: headlineTotal,
      saved: svgTotal - headlineTotal,
    },
    svgBytes: Buffer.byteLength(svg, 'utf8'),
    headlineBytes: Buffer.byteLength(headline, 'utf8'),
  };
}

function savingsPct(baseline: number, lolly: number): number {
  if (baseline <= 0) return 0;
  return Math.round(((baseline - lolly) / baseline) * 1000) / 10;
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function renderMarkdown(data: BenchmarkResult): string {
  const lines: string[] = [];
  lines.push('# MCP Token Benchmark');
  lines.push('');
  lines.push(
    'Reproducible local measurement generated by `node scripts/benchmark-mcp-tokens.ts`. Every file size and MCP schema payload comes directly from this repository checkout with zero fabricated numbers.',
  );
  lines.push('');
  lines.push(
    '> Scope note: [docs/token-workflows.md](../docs/token-workflows.md) covers **design tokens** (colours, spacing, themes). This benchmark measures **AI model tokens** (input/output context consumed by LLMs and MCP clients).',
  );
  lines.push('');
  lines.push('## Tokenizer method');
  lines.push('');
  lines.push(`- **Active tokenizer:** \`${data.tokenizer.id}\` (exact BPE: ${data.tokenizer.exactBpe ? 'yes' : 'no'})`);
  lines.push(`- **Method:** ${data.tokenizer.description}`);
  lines.push(`- **Exact BPE reproduction command:** \`${data.tokenizer.optionalExactCommand}\``);
  lines.push('');
  lines.push('### Calibration against pinned `o200k_base` reference');
  lines.push('');
  lines.push(
    'Cross-check against the 10-city Leeds example in [docs/collaborating-with-agents.md](../docs/collaborating-with-agents.md) (`scripts/count-card-tokens.mjs`):',
  );
  lines.push('');
  lines.push('| Sample | Bytes | Pinned `o200k_base` | `' + data.tokenizer.id + '` |');
  lines.push('|---|---:|---:|---:|');
  lines.push(
    `| One-line SVG (1 card) | ${fmt(data.referenceCalibration.svgBytes)} | ${fmt(data.referenceCalibration.pinnedO200kBasePerCard.svg)} | ${fmt(data.referenceCalibration.measuredPerCard.svg)} |`,
  );
  lines.push(
    `| Headline only (1 card) | ${fmt(data.referenceCalibration.headlineBytes)} | ${fmt(data.referenceCalibration.pinnedO200kBasePerCard.headline)} | ${fmt(data.referenceCalibration.measuredPerCard.headline)} |`,
  );
  lines.push(
    `| Ten cards (SVG vs headline saved) | - | ${fmt(data.referenceCalibration.pinnedO200kBaseTenCards.saved)} | ${fmt(data.referenceCalibration.measuredTenCards.saved)} |`,
  );
  lines.push('');
  lines.push('## 1. Real `SKILL.md` and reference files');
  lines.push('');
  lines.push('| File | Bytes | Lines | Tokens (`' + data.tokenizer.id + '`) |');
  lines.push('|---|---:|---:|---:|');
  for (const item of data.skills.files) {
    lines.push(`| \`${item.path}\` | ${fmt(item.bytes)} | ${fmt(item.lines)} | ${fmt(item.tokens)} |`);
  }
  lines.push('');
  lines.push(
    `Across all **${data.skills.toolSkillAggregate.count}** per-tool \`skills/tools/*/SKILL.md\` files: total ${fmt(data.skills.toolSkillAggregate.totalBytes)} bytes (${fmt(data.skills.toolSkillAggregate.totalTokens)} tokens), median ${fmt(data.skills.toolSkillAggregate.medianTokens)} tokens, mean ${fmt(data.skills.toolSkillAggregate.meanTokens)} tokens, range ${fmt(data.skills.toolSkillAggregate.min.tokens)} (\`${data.skills.toolSkillAggregate.min.path}\`) to ${fmt(data.skills.toolSkillAggregate.max.tokens)} (\`${data.skills.toolSkillAggregate.max.path}\`).`,
  );
  lines.push('');
  lines.push('## 2. Live MCP `tools/list` payload');
  lines.push('');
  lines.push(
    `Measured directly from \`${data.mcpToolsList.source}\`: **${data.mcpToolsList.toolCount} tools**, **${fmt(data.mcpToolsList.fullPayload.bytes)} bytes**, **${fmt(data.mcpToolsList.fullPayload.tokens)} tokens** (\`${data.tokenizer.id}\`).`,
  );
  lines.push('');
  lines.push('### Scoped tool subsets vs full `tools/list`');
  lines.push('');
  lines.push('| Subset | Tools | Bytes | Tokens (`' + data.tokenizer.id + '`) | Notes |');
  lines.push('|---|---|---:|---:|---|');
  lines.push(
    `| Full \`tools/list\` | ${data.mcpToolsList.toolCount} | ${fmt(data.mcpToolsList.fullPayload.bytes)} | ${fmt(data.mcpToolsList.fullPayload.tokens)} | Default MCP catalog schema surface |`,
  );
  for (const s of data.mcpToolsList.subsets) {
    lines.push(`| \`${s.id}\` | ${s.toolNames.length} | ${fmt(s.bytes)} | ${fmt(s.tokens)} | ${s.note} |`);
  }
  lines.push('');
  lines.push('### Top 10 largest MCP tool schemas');
  lines.push('');
  lines.push('| Tool | Bytes | Tokens (`' + data.tokenizer.id + '`) | Share of `tools/list` |');
  lines.push('|---|---:|---:|---:|');
  for (const tool of data.mcpToolsList.tools.slice(0, 10)) {
    const share = Math.round((tool.bytes / data.mcpToolsList.fullPayload.bytes) * 1000) / 10;
    lines.push(`| \`${tool.name}\` | ${fmt(tool.bytes)} | ${fmt(tool.tokens)} | ${share}% |`);
  }
  lines.push('');
  lines.push('## 3. Three representative tasks (payload-only output comparison)');
  lines.push('');
  lines.push(
    'Fixture files live under `benchmarks/fixtures/` and are checked into git so every byte count can be inspected with `wc -c`. Numbers below compare **emitted payload tokens only** (excluding system prompts, user messages, retries, and cached `tools/list` setup). Use the interactive calculator (`docs/site/token-calculator.html`) to model setup amortization, retries, prompt caching, and pricing.',
  );
  lines.push('');
  lines.push('| Task | Baseline raw fixture | Baseline bytes | Baseline tokens | Lolly typed payload | Lolly bytes | Lolly tokens | Payload saved |');
  lines.push('|---|---|---:|---:|---|---:|---:|---:|');
  for (const task of data.tasks) {
    lines.push(
      `| ${task.label} | ${task.baseline.label} | ${fmt(task.baseline.bytes)} | ${fmt(task.baseline.tokens)} | ${task.lolly.label} | ${fmt(task.lolly.bytes)} | ${fmt(task.lolly.tokens)} | ${task.payloadSavingsPct}% |`,
    );
  }
  lines.push('');
  lines.push('### Notes on fixture fidelity');
  lines.push('');
  for (const task of data.tasks) {
    lines.push(`- **${task.label}:** ${task.note}`);
  }
  lines.push('');
  lines.push('## 4. Reproduce and verify');
  lines.push('');
  lines.push('```bash');
  lines.push('node scripts/benchmark-mcp-tokens.ts          # regenerate JSON + Markdown');
  lines.push('node scripts/benchmark-mcp-tokens.ts --check  # fail if checked-in outputs drift');
  lines.push('```');
  lines.push('');
  lines.push('Machine-readable output: [benchmarks/mcp-tokens.json](./mcp-tokens.json).');
  lines.push('');
  return lines.join('\n');
}

async function run() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  const tokArg = args.find((a) => a.startsWith('--tokenizer='))?.split('=')[1] ?? 'lolly-regex-v1';
  const { info, count } = loadTokenizer(tokArg);

  const skillPaths = [
    'skills/lolly/SKILL.md',
    '.claude/skills/lolly/SKILL.md',
    'skills/lolly/reference/rebrand.md',
    'skills/lolly/reference/recreate.md',
    'skills/lolly/reference/design.md',
    'skills/lolly/reference/chart.md',
    'skills/lolly/reference/deck.md',
    'skills/lolly/reference/design-system.md',
    'skills/lolly/reference/surfaces.md',
    'skills/tools/card/SKILL.md',
    'skills/tools/chart/SKILL.md',
    'skills/tools/deck-studio/SKILL.md',
    'skills/tools/rebrand-deck/SKILL.md',
    'community/design/SKILL.md',
    'community/diagram-builder/SKILL.md',
  ];

  const skillFiles = skillPaths.map((p) => measureFile(p, count));
  const toolSkillAggregate = measureToolSkillsAggregate(count);
  const mcpToolsList = await measureMcpToolsList(count);
  const referenceCalibration = measureReferenceCalibration(count);

  const callsRaw = readFileSync(path.join(ROOT, 'benchmarks/fixtures/lolly-calls.json'), 'utf8');
  const calls = JSON.parse(callsRaw) as Record<string, unknown>;

  const rawPptx = measureFile('benchmarks/fixtures/raw-12-slide-pptx.xml', count);
  const raw50Cards = measureFile('benchmarks/fixtures/raw-50-card-batch.svg', count);
  const csv50Rows = measureFile('benchmarks/fixtures/campaign-50-rows.csv', count);
  const rawChart = measureFile('benchmarks/fixtures/raw-multi-series-chart.svg', count);

  const rebrandPairText = JSON.stringify([calls.pptxRebrandPlan, calls.pptxRebrandCompile]);
  const rebrandPair = measureText(rebrandPairText, count);
  const compose12Text = JSON.stringify(calls.pptxCompose12Slides);
  const compose12 = measureText(compose12Text, count);
  const singleCardCall = measureText(JSON.stringify(calls.campaignSingleCardCall), count);
  const bom50Call = measureText(JSON.stringify(calls.campaign50RowsBom), count);
  const chartCall = measureText(JSON.stringify(calls.multiSeriesChartCall), count);
  const chartUpdate = measureText(JSON.stringify(calls.multiSeriesChartUpdateDelta), count);

  // Task 3 models 1 initial chart + 5 updates = 6 emits.
  const chartBaseline6 = {
    bytes: rawChart.bytes * 6,
    chars: rawChart.chars * 6,
    lines: rawChart.lines * 6,
    tokens: rawChart.tokens * 6,
  };
  const chartLolly6 = {
    bytes: chartCall.bytes + chartUpdate.bytes * 5,
    chars: chartCall.chars + chartUpdate.chars * 5,
    lines: chartCall.lines + chartUpdate.lines * 5,
    tokens: chartCall.tokens + chartUpdate.tokens * 5,
  };

  // Batch CSV: 1 setup card call + 50 rows of CSV data (vs 50 full SVGs).
  const batchCsvPlusSetup = {
    bytes: singleCardCall.bytes + csv50Rows.bytes,
    chars: singleCardCall.chars + csv50Rows.chars,
    lines: singleCardCall.lines + csv50Rows.lines,
    tokens: singleCardCall.tokens + csv50Rows.tokens,
  };

  const tasks = [
    {
      id: 'pptx-rebrand-12-slides',
      label: '12-slide rebranded PPTX (rebrand)',
      baseline: { label: '`raw-12-slide-pptx.xml` (theme + 12 `p:sld`)', ...rawPptx },
      lolly: { label: '`lolly_rebrand` plan + compile calls', ...rebrandPair },
      payloadSavingsPct: savingsPct(rawPptx.tokens, rebrandPair.tokens),
      note: 'Baseline is a minimal OOXML floor (theme1.xml + 12 slide XMLs, excluding masters, layouts, rels, and content types). Binary deck bytes ride out-of-band as file handles rather than model output tokens.',
    },
    {
      id: 'pptx-compose-12-slides',
      label: '12-slide PPTX (compose from master)',
      baseline: { label: '`raw-12-slide-pptx.xml` (theme + 12 `p:sld`)', ...rawPptx },
      lolly: { label: '`lolly_compose` 12-slide spec JSON', ...compose12 },
      payloadSavingsPct: savingsPct(rawPptx.tokens, compose12.tokens),
      note: 'Compares regenerating all 12 slide XML files vs passing a typed slide-master spec naming archetypes and slot text.',
    },
    {
      id: 'campaign-50-rows-csv',
      label: '50-row campaign batch (1 setup + CSV)',
      baseline: { label: '`raw-50-card-batch.svg` (50 standalone SVGs)', ...raw50Cards },
      lolly: { label: '1 `lolly_render` (`card`) + `campaign-50-rows.csv`', ...batchCsvPlusSetup },
      payloadSavingsPct: savingsPct(raw50Cards.tokens, batchCsvPlusSetup.tokens),
      note: 'When the 50-row CSV already exists from a spreadsheet, assets #2 through #50 use 0 model tokens in Lolly Batch. Here the CSV bytes are counted conservatively to show an upper bound when the model writes every row.',
    },
    {
      id: 'campaign-50-rows-bom',
      label: '50-row campaign batch (`lolly_bom` JSON)',
      baseline: { label: '`raw-50-card-batch.svg` (50 standalone SVGs)', ...raw50Cards },
      lolly: { label: '`lolly_bom` call with 50 inline row objects', ...bom50Call },
      payloadSavingsPct: savingsPct(raw50Cards.tokens, bom50Call.tokens),
      note: 'Shows the single structured `lolly_bom` MCP JSON payload carrying all 50 row objects inline; still omits repeated SVG layout, font, and colour markup.',
    },
    {
      id: 'multi-series-chart-initial',
      label: 'Multi-series chart (initial 4x6)',
      baseline: { label: '`raw-multi-series-chart.svg` (1 SVG)', ...rawChart },
      lolly: { label: '`lolly_render` (`chart`) call', ...chartCall },
      payloadSavingsPct: savingsPct(rawChart.tokens, chartCall.tokens),
      note: 'Single grouped bar chart (4 series x 6 quarters = 24 data points) with title, subtitle, legend, gridlines, and accessible SVG labels.',
    },
    {
      id: 'multi-series-chart-6-emits',
      label: 'Multi-series chart (1 + 5 updates)',
      baseline: { label: '6 x `raw-multi-series-chart.svg`', ...chartBaseline6 },
      lolly: { label: '1 initial + 5 `chart` updates', ...chartLolly6 },
      payloadSavingsPct: savingsPct(chartBaseline6.tokens, chartLolly6.tokens),
      note: 'Matches the fair-comparison brief in docs/collaborating-with-agents.md: update values five times and compare every value, unit, and legend after each edit.',
    },
  ];

  const data = {
    schemaVersion: 1,
    tokenizer: info,
    scopeNote:
      'Measures AI model tokens (prompts, SKILL.md, MCP tool schemas, emitted payloads), not DTCG design tokens (see docs/token-workflows.md).',
    referenceCalibration,
    skills: {
      files: skillFiles,
      toolSkillAggregate,
    },
    mcpToolsList,
    fixtures: [rawPptx, raw50Cards, csv50Rows, rawChart],
    tasks,
  };

  const jsonOut = JSON.stringify(data, null, 2) + '\n';
  // Let readers reproduce exact counts without replacing the calculator's
  // dependency-free estimate files in their checkout.
  if (args.includes('--stdout')) {
    if (checkOnly) throw new Error('Choose either --stdout or --check.');
    process.stdout.write(jsonOut);
    return;
  }
  const mdOut = renderMarkdown(data);

  if (checkOnly) {
    const curJson = existsSync(OUT_JSON) ? readFileSync(OUT_JSON, 'utf8') : '';
    const curMd = existsSync(OUT_MD) ? readFileSync(OUT_MD, 'utf8') : '';
    if (curJson !== jsonOut || curMd !== mdOut) {
      console.error('benchmarks/mcp-tokens.{json,md} are out of date. Run: node scripts/benchmark-mcp-tokens.ts');
      process.exit(1);
    }
    console.log('OK: benchmarks/mcp-tokens.{json,md} match deterministic output.');
    return;
  }

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT_JSON, jsonOut);
  writeFileSync(OUT_MD, mdOut);
  console.log(`Wrote ${path.relative(ROOT, OUT_JSON)} and ${path.relative(ROOT, OUT_MD)} (${info.id}).`);
}

type BenchmarkResult = {
  schemaVersion: number;
  tokenizer: TokenizerInfo;
  scopeNote: string;
  referenceCalibration: ReturnType<typeof measureReferenceCalibration>;
  skills: {
    files: NamedMetric[];
    toolSkillAggregate: ReturnType<typeof measureToolSkillsAggregate>;
  };
  mcpToolsList: Awaited<ReturnType<typeof measureMcpToolsList>>;
  fixtures: NamedMetric[];
  tasks: Array<{
    id: string;
    label: string;
    baseline: CountMetrics & { label: string };
    lolly: CountMetrics & { label: string };
    payloadSavingsPct: number;
    note: string;
  }>;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await run();
}
