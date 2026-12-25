// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import {
  ASSET_PROFILES,
  BENCHMARK_SETUP,
  MODEL_PRESETS,
  computeTokenComparison,
  mountTokenCalculator,
} from '../docs/site/token-calculator.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadBenchmark() {
  return JSON.parse(readFileSync(path.join(ROOT, 'benchmarks/mcp-tokens.json'), 'utf8'));
}

test('zero-token batch amortization keeps Lolly tokens flat above asset #1', () => {
  const social = ASSET_PROFILES.social;
  const run = (batchSize: number) =>
    computeTokenComparison({
      batchSize,
      baselineInputPerAsset: social.baselineInputPerAsset,
      baselineOutputPerAsset: social.baselineOutputPerAsset,
      retryTurns: social.retryTurns,
      lollySetupTokens: social.lollySetupTokens,
      lollyFirstAssetInput: social.lollyFirstAssetInput,
      lollyFirstAssetOutput: social.lollyFirstAssetOutput,
      lollyExtraAssetInput: 0,
      lollyExtraAssetOutput: 0,
      inputPricePerMillion: 3,
      outputPricePerMillion: 15,
      usePromptCache: false,
    });

  const one = run(1);
  const twentyFive = run(25);
  const hundred = run(100);
  const fiveHundred = run(500);

  assert.equal(one.zeroTokenBatchActive, true);
  assert.equal(one.lolly.extraTotal, 0);
  assert.equal(twentyFive.lolly.extraAssets, 24);
  assert.equal(twentyFive.lolly.extraTotal, 0);
  assert.equal(hundred.lolly.totalTokens, one.lolly.totalTokens);
  assert.equal(fiveHundred.lolly.totalTokens, one.lolly.totalTokens);
  assert.equal(hundred.baseline.totalTokens, one.baseline.totalTokens * 100);
  assert.ok(one.tokensSaved < 0, 'single card with uncached setup should honestly show negative savings');
  assert.ok(twentyFive.tokensSaved > 0, 'batch of 25 social cards should amortize setup cleanly');
  // 14,751 setup + 502 call tokens versus 1,965 per generated card.
  assert.equal(one.breakEvenAsset, 8);
  assert.ok(run(7).tokensSaved < 0);
  assert.ok(run(8).tokensSaved > 0);
});

test('retry turns, pricing presets, and prompt-cache billing compute exact costs', () => {
  const r = computeTokenComparison({
    batchSize: 10,
    baselineInputPerAsset: 1000,
    baselineOutputPerAsset: 2000,
    retryTurns: 1.5,
    lollySetupTokens: 10000,
    lollyFirstAssetInput: 500,
    lollyFirstAssetOutput: 500,
    lollyExtraAssetInput: 0,
    lollyExtraAssetOutput: 0,
    inputPricePerMillion: 3,
    outputPricePerMillion: 15,
    usePromptCache: true,
  });

  // attemptMultiplier = 2.5 -> 25,000 input + 50,000 output = 75,000 baseline tokens
  assert.equal(r.attemptMultiplier, 2.5);
  assert.equal(r.baseline.inputTokens, 25000);
  assert.equal(r.baseline.outputTokens, 50000);
  assert.equal(r.baseline.totalTokens, 75000);
  assert.ok(Math.abs(r.baseline.cost - (25000 * 3 + 50000 * 15) / 1e6) < 1e-12);

  // Raw Lolly token count stays unmasked at 11,000; billing applies 10% read rate to setup (10,000).
  assert.equal(r.lolly.totalTokens, 11000);
  const expectedCachedCost = (10000 * 0.3 + 500 * 3 + 500 * 15) / 1e6;
  assert.ok(Math.abs(r.lolly.cost - expectedCachedCost) < 1e-12);

  const local = computeTokenComparison({
    batchSize: 10,
    baselineInputPerAsset: 1000,
    baselineOutputPerAsset: 2000,
    retryTurns: 0,
    lollySetupTokens: 10000,
    lollyFirstAssetInput: 500,
    lollyFirstAssetOutput: 500,
    lollyExtraAssetInput: 0,
    lollyExtraAssetOutput: 0,
    inputPricePerMillion: MODEL_PRESETS.local.inputPerMillion,
    outputPricePerMillion: MODEL_PRESETS.local.outputPerMillion,
    usePromptCache: false,
  });
  assert.equal(local.baseline.cost, 0);
  assert.equal(local.lolly.cost, 0);
});

test('calculator defaults stay pinned to measured benchmarks/mcp-tokens.json values', () => {
  const bench = loadBenchmark();
  const skillsByPath = new Map(bench.skills.files.map((f: { path: string; tokens: number }) => [f.path, f.tokens]));
  const subsetsById = new Map(bench.mcpToolsList.subsets.map((s: { id: string; tokens: number }) => [s.id, s.tokens]));
  const tasksById = new Map(bench.tasks.map((t: { id: string; baseline: { tokens: number }; lolly: { tokens: number } }) => [t.id, t]));

  assert.equal(BENCHMARK_SETUP.fullToolsList, bench.mcpToolsList.fullPayload.tokens);
  const html = readFileSync(path.join(ROOT, 'docs/site/token-calculator.html'), 'utf8');
  assert.ok(html.includes(`estimated ${BENCHMARK_SETUP.fullToolsList.toLocaleString('en-US')} tokens`));
  assert.ok(html.includes(`name="lollySetupTokens" min="0" step="100" value="${ASSET_PROFILES.social.lollySetupTokens}"`));
  assert.equal(BENCHMARK_SETUP.skillCore, skillsByPath.get('skills/lolly/SKILL.md'));
  assert.equal(BENCHMARK_SETUP.cardSkill, skillsByPath.get('skills/tools/card/SKILL.md'));
  assert.equal(BENCHMARK_SETUP.chartSkill, skillsByPath.get('skills/tools/chart/SKILL.md'));
  assert.equal(BENCHMARK_SETUP.minimalRenderLoop, subsetsById.get('minimal-render-loop'));
  assert.equal(BENCHMARK_SETUP.deckComposePair, subsetsById.get('deck-compose-pair'));
  assert.equal(BENCHMARK_SETUP.deckRebrandPair, subsetsById.get('deck-rebrand-pair'));

  const pptxTask = tasksById.get('pptx-compose-12-slides') as { baseline: { tokens: number }; lolly: { tokens: number } };
  const chartTask = tasksById.get('multi-series-chart-initial') as { baseline: { tokens: number }; lolly: { tokens: number } };
  assert.equal(ASSET_PROFILES.pptx.baselineOutputPerAsset, pptxTask.baseline.tokens);
  assert.equal(ASSET_PROFILES.pptx.lollyFirstAssetOutput, pptxTask.lolly.tokens);
  assert.equal(ASSET_PROFILES.chart.baselineOutputPerAsset, chartTask.baseline.tokens);
  assert.equal(ASSET_PROFILES.chart.lollyFirstAssetOutput, chartTask.lolly.tokens);
});

test('benchmarks/mcp-tokens.json schema matches checked-in fixtures on disk', () => {
  const bench = loadBenchmark();
  assert.equal(bench.schemaVersion, 1);
  assert.equal(bench.tokenizer.id, 'lolly-regex-v1');
  assert.equal(bench.mcpToolsList.toolCount, 30);
  assert.equal(bench.mcpToolsList.tools.length, 30);
  assert.equal(bench.referenceCalibration.pinnedO200kBasePerCard.svg, 72);
  assert.equal(bench.referenceCalibration.pinnedO200kBasePerCard.headline, 4);
  assert.equal(bench.referenceCalibration.pinnedO200kBaseTenCards.saved, 680);
  assert.ok(bench.tasks.length >= 6);

  for (const fixture of bench.fixtures) {
    const abs = path.join(ROOT, fixture.path);
    assert.ok(existsSync(abs), `Missing fixture: ${fixture.path}`);
    const actualBytes = Buffer.byteLength(readFileSync(abs, 'utf8'), 'utf8');
    assert.equal(actualBytes, fixture.bytes, `Byte drift for ${fixture.path}`);
  }
});

test('calculator HTML component is dependency-free, accessible, and vernacular-clean', () => {
  const html = readFileSync(path.join(ROOT, 'docs/site/token-calculator.html'), 'utf8');
  const css = readFileSync(path.join(ROOT, 'docs/site/token-calculator.css'), 'utf8');
  const js = readFileSync(path.join(ROOT, 'docs/site/token-calculator.js'), 'utf8');
  const md = readFileSync(path.join(ROOT, 'benchmarks/mcp-tokens.md'), 'utf8');
  const script = readFileSync(path.join(ROOT, 'scripts/benchmark-mcp-tokens.ts'), 'utf8');

  assert.doesNotMatch(html, /<(?:script|link)[^>]+https?:\/\//i, 'No external CDN scripts or stylesheets allowed');
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /role="radiogroup"/);
  assert.match(html, /token-calculator\.css/);
  assert.match(html, /token-calculator\.js/);
  assert.match(css, /prefers-color-scheme:\s*dark/);

  // Guard against banned characters (em dash, section sign, non-breaking space, zero-width space).
  const banned = /\u2014|\u00A7|\u00A0|\u200B|\u200C|\u200D|\uFEFF/;
  for (const [name, content] of [
    ['token-calculator.html', html],
    ['token-calculator.css', css],
    ['token-calculator.js', js],
    ['mcp-tokens.md', md],
    ['benchmark-mcp-tokens.ts', script],
  ] as const) {
    assert.doesNotMatch(content, banned, `Banned unicode character found in ${name}`);
  }
});

test('mountTokenCalculator updates DOM outputs across presets without rounding 99.96% to 100%', () => {
  const html = readFileSync(path.join(ROOT, 'docs/site/token-calculator.html'), 'utf8');
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const ctrl = mountTokenCalculator(doc);
  assert.ok(ctrl);

  const out = (k: string) => doc.querySelector(`[data-out="${k}"]`)!.textContent;
  assert.equal(out('amortExtraTotal'), '0');
  assert.equal(out('breakEven'), 'Asset #8');

  const pptx = doc.querySelector<HTMLInputElement>('[name="assetType"][value="pptx"]')!;
  pptx.checked = true;
  pptx.dispatchEvent(new dom.window.Event('change'));
  assert.equal(out('costSavingsPct'), 'Save 99.9%');
  assert.equal(out('breakEven'), 'Asset #1');

  const fullList = doc.querySelector<HTMLInputElement>('[name="includeFullToolsList"]')!;
  fullList.checked = true;
  fullList.dispatchEvent(new dom.window.Event('change'));
  assert.equal(doc.querySelector<HTMLInputElement>('[name="lollySetupTokens"]')!.value, String(BENCHMARK_SETUP.skillCore + BENCHMARK_SETUP.fullToolsList));

  doc.querySelector<HTMLButtonElement>('[data-action="reset"]')!.click();
  assert.equal(doc.querySelector<HTMLInputElement>('[name="batchSize"]')!.value, '100');
  assert.equal(fullList.checked, false);
  dom.window.close();
});

test('published token counts match the comparison and distinguish setup from samples', () => {
  const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');
  const data = JSON.parse(read('benchmarks/mcp-tokens-o200k.json'));
  const article = read('docs/compare-ai-design-mcps.md');
  assert.ok(article.includes('](/info/mcp-tokens.json)'));
  assert.match(data.source, /\/tree\/[a-f0-9]{40}$/);
  assert.ok(data.reproduce.includes('--tokenizer=' + data.encoding));
  assert.ok(data.reproduce.includes(data.tokenizer));
  assert.equal(data.samples.length, 3);
  const format = (n: number) => n.toLocaleString('en-US');
  for (const sample of data.samples) {
    const row = article.split('\n').find(line => line.startsWith('|') && line.includes(format(sample.markupTokens)));
    assert.ok(row?.includes(format(sample.inputTokens)), sample.id);
  }
  for (const setup of [data.setup.fullCatalog, data.setup.renderLoop]) {
    assert.ok(article.includes(format(setup.tokens)));
  }
});
