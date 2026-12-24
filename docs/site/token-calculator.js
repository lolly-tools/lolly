// SPDX-License-Identifier: MPL-2.0
/**
 * Dependency-free "Token Burn vs. Lolly MCP" calculator logic and DOM controller.
 * Defaults match measured outputs in benchmarks/mcp-tokens.json (tokenizer: lolly-regex-v1).
 * Exported pure functions can be imported directly by node:test without a bundler or DOM.
 */

export const BENCHMARK_SETUP = Object.freeze({
  fullToolsList: 76054,
  skillCore: 6707,
  minimalRenderLoop: 5382,
  deckComposePair: 11364,
  deckRebrandPair: 14007,
  cardSkill: 695,
  chartSkill: 2025,
});

export const ASSET_PROFILES = Object.freeze({
  pptx: Object.freeze({
    id: 'pptx',
    label: '12-slide PPTX deck',
    sourceNote: 'Defaults from benchmarks/mcp-tokens.json: raw-12-slide-pptx.xml vs lolly_compose (12-slide spec).',
    baselineOutputPerAsset: 23395,
    baselineInputPerAsset: 1600,
    retryTurns: 1.5,
    lollySetupTokens: BENCHMARK_SETUP.skillCore + BENCHMARK_SETUP.deckComposePair,
    lollyFirstAssetInput: 600,
    lollyFirstAssetOutput: 1068,
    lollyExtraAssetInput: 0,
    lollyExtraAssetOutput: 0,
    defectBaseline: 'Manual XML edits; theme hex drift, font substitution, and slide text overflow require extra retry turns.',
    defectLolly: 'Slide-master archetypes bind approved tokens and fonts; lolly_check reports clipping and contrast layer by layer.',
  }),
  chart: Object.freeze({
    id: 'chart',
    label: 'Multi-series chart',
    sourceNote: 'Defaults from benchmarks/mcp-tokens.json: raw-multi-series-chart.svg (4x6) vs lolly_render chart.',
    baselineOutputPerAsset: 2780,
    baselineInputPerAsset: 900,
    retryTurns: 1.0,
    lollySetupTokens: BENCHMARK_SETUP.skillCore + BENCHMARK_SETUP.chartSkill + BENCHMARK_SETUP.minimalRenderLoop,
    lollyFirstAssetInput: 450,
    lollyFirstAssetOutput: 165,
    lollyExtraAssetInput: 0,
    lollyExtraAssetOutput: 0,
    defectBaseline: 'Regenerating SVG axes, bars, and legends risks shifted bar heights, dropped labels, and low-contrast series colours.',
    defectLolly: 'CSV data binds directly to declared chart inputs; colours, legends, and accessible SVG titles stay deterministic.',
  }),
  social: Object.freeze({
    id: 'social',
    label: 'Social card batch',
    sourceNote: 'Defaults from benchmarks/mcp-tokens.json: raw-50-card-batch.svg avg per card vs 1 card call + Batch CSV.',
    baselineOutputPerAsset: 610,
    baselineInputPerAsset: 700,
    retryTurns: 0.5,
    lollySetupTokens: BENCHMARK_SETUP.skillCore + BENCHMARK_SETUP.cardSkill + BENCHMARK_SETUP.minimalRenderLoop,
    lollyFirstAssetInput: 400,
    lollyFirstAssetOutput: 102,
    lollyExtraAssetInput: 0,
    lollyExtraAssetOutput: 0,
    defectBaseline: 'Each card repeats SVG styling and risks inconsistent logo clear space, unapproved hex codes, and clipped headlines.',
    defectLolly: 'Asset #1 locks the card layout; Lolly Batch renders rows #2 through #N with zero model calls and flags overflow exceptions.',
  }),
});

export const MODEL_PRESETS = Object.freeze({
  balanced: Object.freeze({ id: 'balanced', label: 'Balanced tier (editable preset)', inputPerMillion: 3.0, outputPerMillion: 15.0 }),
  flagship: Object.freeze({ id: 'flagship', label: 'Flagship tier (editable preset)', inputPerMillion: 15.0, outputPerMillion: 75.0 }),
  fast: Object.freeze({ id: 'fast', label: 'Fast / small tier (editable preset)', inputPerMillion: 0.25, outputPerMillion: 2.0 }),
  local: Object.freeze({ id: 'local', label: 'Local (Ollama / LM Studio)', inputPerMillion: 0.0, outputPerMillion: 0.0 }),
  custom: Object.freeze({ id: 'custom', label: 'Custom $/1M rates', inputPerMillion: 3.0, outputPerMillion: 15.0 }),
});

function nonNeg(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * Pure calculation for baseline raw LLM generation vs Lolly MCP / CLI batching.
 *
 * Baseline: every asset pays (prompt input + raw output) multiplied by (1 + retryTurns).
 * Lolly:    asset #1 pays (setup tokens + asset #1 call input/output).
 *           When usePromptCache is true, 90% of setup tokens are priced at the cached-read rate
 *           (10% of standard input price) across batch runs, while token count stays unmasked.
 *           Assets #2..N pay only lollyExtraAssetInput and lollyExtraAssetOutput
 *           (both default to 0 for zero-token CSV/data-driven batch amortization).
 */
export function computeTokenComparison(rawInput) {
  const batchSize = Math.max(1, Math.round(nonNeg(rawInput.batchSize, 1)));
  const baselineInputPerAsset = nonNeg(rawInput.baselineInputPerAsset, 0);
  const baselineOutputPerAsset = nonNeg(rawInput.baselineOutputPerAsset, 0);
  const retryTurns = nonNeg(rawInput.retryTurns, 0);
  const lollySetupTokens = nonNeg(rawInput.lollySetupTokens, 0);
  const lollyFirstAssetInput = nonNeg(rawInput.lollyFirstAssetInput, 0);
  const lollyFirstAssetOutput = nonNeg(rawInput.lollyFirstAssetOutput, 0);
  const lollyExtraAssetInput = nonNeg(rawInput.lollyExtraAssetInput, 0);
  const lollyExtraAssetOutput = nonNeg(rawInput.lollyExtraAssetOutput, 0);
  const inputPricePerMillion = nonNeg(rawInput.inputPricePerMillion, 0);
  const outputPricePerMillion = nonNeg(rawInput.outputPricePerMillion, 0);
  const usePromptCache = Boolean(rawInput.usePromptCache);

  const attemptMultiplier = 1 + retryTurns;
  const baselinePerAssetInput = baselineInputPerAsset * attemptMultiplier;
  const baselinePerAssetOutput = baselineOutputPerAsset * attemptMultiplier;
  const baselineInputTokens = baselinePerAssetInput * batchSize;
  const baselineOutputTokens = baselinePerAssetOutput * batchSize;
  const baselineTotalTokens = baselineInputTokens + baselineOutputTokens;
  const baselineCost =
    (baselineInputTokens * inputPricePerMillion + baselineOutputTokens * outputPricePerMillion) / 1e6;

  const extraAssets = Math.max(0, batchSize - 1);
  const lollyAsset1Input = lollySetupTokens + lollyFirstAssetInput;
  const lollyAsset1Output = lollyFirstAssetOutput;
  const lollyExtraInput = extraAssets * lollyExtraAssetInput;
  const lollyExtraOutput = extraAssets * lollyExtraAssetOutput;
  const lollyInputTokens = lollyAsset1Input + lollyExtraInput;
  const lollyOutputTokens = lollyAsset1Output + lollyExtraOutput;
  const lollyTotalTokens = lollyInputTokens + lollyOutputTokens;

  // Transparent prompt-cache model: when enabled, setup tokens are billed at 10% read rate
  // (modeling an already-warm prefix across repeat jobs). Total raw tokens remain unchanged.
  const effectiveSetupRate = usePromptCache ? inputPricePerMillion * 0.1 : inputPricePerMillion;
  const billedNonSetupInput = lollyFirstAssetInput + lollyExtraInput;
  const lollyCost =
    (lollySetupTokens * effectiveSetupRate +
      billedNonSetupInput * inputPricePerMillion +
      lollyOutputTokens * outputPricePerMillion) /
    1e6;

  const tokensSaved = baselineTotalTokens - lollyTotalTokens;
  const tokenSavingsPct = baselineTotalTokens > 0 ? (tokensSaved / baselineTotalTokens) * 100 : 0;
  const costSaved = baselineCost - lollyCost;
  const costSavingsPct = baselineCost > 0 ? (costSaved / baselineCost) * 100 : 0;

  // Marginal comparison above asset #1 for honest break-even calculation.
  const baselinePerAssetTotal = baselinePerAssetInput + baselinePerAssetOutput;
  const lollyExtraPerAssetTotal = lollyExtraAssetInput + lollyExtraAssetOutput;
  const marginalTokenGain = baselinePerAssetTotal - lollyExtraPerAssetTotal;
  const asset1TokenDiff = lollyAsset1Input + lollyAsset1Output - baselinePerAssetTotal;

  let breakEvenAsset = null;
  if (asset1TokenDiff <= 0) {
    breakEvenAsset = 1;
  } else if (marginalTokenGain > 0) {
    breakEvenAsset = 1 + Math.ceil(asset1TokenDiff / marginalTokenGain);
  }

  return {
    batchSize,
    attemptMultiplier,
    baseline: {
      inputTokens: Math.round(baselineInputTokens),
      outputTokens: Math.round(baselineOutputTokens),
      totalTokens: Math.round(baselineTotalTokens),
      cost: baselineCost,
      costPerAsset: baselineCost / batchSize,
      perAssetTotal: Math.round(baselinePerAssetTotal),
    },
    lolly: {
      setupTokens: Math.round(lollySetupTokens),
      asset1Input: Math.round(lollyAsset1Input),
      asset1Output: Math.round(lollyAsset1Output),
      asset1Total: Math.round(lollyAsset1Input + lollyAsset1Output),
      extraAssets,
      extraInput: Math.round(lollyExtraInput),
      extraOutput: Math.round(lollyExtraOutput),
      extraTotal: Math.round(lollyExtraInput + lollyExtraOutput),
      inputTokens: Math.round(lollyInputTokens),
      outputTokens: Math.round(lollyOutputTokens),
      totalTokens: Math.round(lollyTotalTokens),
      cost: lollyCost,
      costPerAsset: lollyCost / batchSize,
    },
    tokensSaved: Math.round(tokensSaved),
    tokenSavingsPct,
    costSaved,
    costSavingsPct,
    breakEvenAsset,
    zeroTokenBatchActive: lollyExtraAssetInput === 0 && lollyExtraAssetOutput === 0,
  };
}

function fmtInt(n) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);
}

function fmtUsd(n) {
  const abs = Math.abs(n);
  if (abs > 0 && abs < 0.01) {
    return (n < 0 ? '-$' : '$') + abs.toFixed(4);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function fmtPct(n) {
  const abs = Math.abs(n);
  if (abs >= 99.9 && abs < 100) return `${n < 0 ? '-' : ''}99.9%`;
  return `${Math.round(n * 10) / 10}%`;
}

function renderAmortizationChart(svg, input, result) {
  if (!svg) return;
  const w = 540;
  const h = 190;
  const ml = 58;
  const mr = 18;
  const mt = 18;
  const mb = 32;
  const pw = w - ml - mr;
  const ph = h - mt - mb;
  const nMax = Math.max(2, result.batchSize);
  const steps = Math.min(20, nMax);
  const xs = [];
  for (let i = 0; i <= steps; i += 1) {
    const n = i === 0 ? 1 : Math.round(1 + ((nMax - 1) * i) / steps);
    if (xs[xs.length - 1] !== n) xs.push(n);
  }

  const basePts = xs.map((n) => ({
    n,
    y: n * (nonNeg(input.baselineInputPerAsset) + nonNeg(input.baselineOutputPerAsset)) * result.attemptMultiplier,
  }));
  const lollyPts = xs.map((n) => ({
    n,
    y:
      result.lolly.asset1Total +
      Math.max(0, n - 1) * (nonNeg(input.lollyExtraAssetInput) + nonNeg(input.lollyExtraAssetOutput)),
  }));
  const maxY = Math.max(1000, ...basePts.map((p) => p.y), ...lollyPts.map((p) => p.y)) * 1.08;

  const xPos = (n) => (ml + ((n - 1) / Math.max(1, nMax - 1)) * pw).toFixed(1);
  const yPos = (y) => (mt + ph - (y / maxY) * ph).toFixed(1);
  const poly = (pts) => pts.map((p) => `${xPos(p.n)},${yPos(p.y)}`).join(' ');

  const shortNum = (v) => {
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `${Math.round(v / 1e3)}k`;
    return String(Math.round(v));
  };

  const gridYs = [0, 0.5, 1].map((frac) => {
    const val = maxY * frac;
    const y = yPos(val);
    return `<line x1="${ml}" y1="${y}" x2="${w - mr}" y2="${y}" stroke="currentColor" stroke-opacity="0.14" stroke-dasharray="${frac === 0 ? '' : '3 3'}"/>` +
      `<text x="${ml - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity="0.72" font-family="ui-monospace, monospace">${shortNum(val)}</text>`;
  }).join('');

  const beMarker =
    result.breakEvenAsset && result.breakEvenAsset > 1 && result.breakEvenAsset <= nMax
      ? `<line x1="${xPos(result.breakEvenAsset)}" y1="${mt}" x2="${xPos(result.breakEvenAsset)}" y2="${mt + ph}" stroke="currentColor" stroke-opacity="0.4" stroke-dasharray="4 3"/>` +
        `<text x="${Number(xPos(result.breakEvenAsset)) + 4}" y="${mt + 12}" font-size="10" fill="currentColor" fill-opacity="0.8">Break-even #${result.breakEvenAsset}</text>`
      : '';

  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML =
    `${gridYs}` +
    `${beMarker}` +
    `<polyline fill="none" stroke="var(--ltc-baseline)" stroke-width="2.5" stroke-linejoin="round" points="${poly(basePts)}"/>` +
    `<polyline fill="none" stroke="var(--ltc-accent)" stroke-width="2.8" stroke-linejoin="round" points="${poly(lollyPts)}"/>` +
    `<circle cx="${xPos(1)}" cy="${yPos(lollyPts[0].y)}" r="4" fill="var(--ltc-accent)"/>` +
    `<text x="${ml}" y="${h - 8}" font-size="11" fill="currentColor" fill-opacity="0.72" font-family="ui-monospace, monospace">#1</text>` +
    `<text x="${w - mr}" y="${h - 8}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity="0.72" font-family="ui-monospace, monospace">#${fmtInt(nMax)} assets</text>`;
}

export function mountTokenCalculator(root = document) {
  const host = root.querySelector('[data-ltc]');
  if (!host) return null;

  const $ = (sel) => host.querySelector(sel);
  const put = (key, text) => {
    const el = host.querySelector(`[data-out="${key}"]`);
    if (el) el.textContent = text;
  };

  const batchRange = $('[name="batchRange"]');
  const batchNumber = $('[name="batchSize"]');
  const baselineInput = $('[name="baselineInputPerAsset"]');
  const baselineOutput = $('[name="baselineOutputPerAsset"]');
  const retryTurns = $('[name="retryTurns"]');
  const setupTokens = $('[name="lollySetupTokens"]');
  const firstInput = $('[name="lollyFirstAssetInput"]');
  const firstOutput = $('[name="lollyFirstAssetOutput"]');
  const extraInput = $('[name="lollyExtraAssetInput"]');
  const extraOutput = $('[name="lollyExtraAssetOutput"]');
  const fullListToggle = $('[name="includeFullToolsList"]');
  const cacheToggle = $('[name="usePromptCache"]');
  const pricingSelect = $('[name="pricingPreset"]');
  const inputPrice = $('[name="inputPricePerMillion"]');
  const outputPrice = $('[name="outputPricePerMillion"]');
  const resetBtn = $('[data-action="reset"]');
  const chartSvg = $('[data-chart]');

  let currentAsset = 'social';
  let scopedSetupValue = ASSET_PROFILES.social.lollySetupTokens;

  function applyAssetProfile(assetId) {
    const profile = ASSET_PROFILES[assetId] || ASSET_PROFILES.social;
    currentAsset = profile.id;
    scopedSetupValue = profile.lollySetupTokens;
    baselineInput.value = String(profile.baselineInputPerAsset);
    baselineOutput.value = String(profile.baselineOutputPerAsset);
    retryTurns.value = String(profile.retryTurns);
    firstInput.value = String(profile.lollyFirstAssetInput);
    firstOutput.value = String(profile.lollyFirstAssetOutput);
    extraInput.value = String(profile.lollyExtraAssetInput);
    extraOutput.value = String(profile.lollyExtraAssetOutput);
    setupTokens.value = String(
      fullListToggle.checked
        ? BENCHMARK_SETUP.skillCore + BENCHMARK_SETUP.fullToolsList
        : scopedSetupValue,
    );
    put('profileNote', profile.sourceNote);
    put('defectBaseline', profile.defectBaseline);
    put('defectLolly', profile.defectLolly);
  }

  function applyPricingPreset(presetId) {
    const preset = MODEL_PRESETS[presetId] || MODEL_PRESETS.balanced;
    if (preset.id !== 'custom') {
      inputPrice.value = String(preset.inputPerMillion);
      outputPrice.value = String(preset.outputPerMillion);
    }
  }

  function syncBatchChips(val) {
    host.querySelectorAll('[name="batchPreset"]').forEach((radio) => {
      radio.checked = Number(radio.value) === Number(val);
    });
  }

  function readState() {
    return {
      batchSize: batchNumber.value,
      baselineInputPerAsset: baselineInput.value,
      baselineOutputPerAsset: baselineOutput.value,
      retryTurns: retryTurns.value,
      lollySetupTokens: setupTokens.value,
      lollyFirstAssetInput: firstInput.value,
      lollyFirstAssetOutput: firstOutput.value,
      lollyExtraAssetInput: extraInput.value,
      lollyExtraAssetOutput: extraOutput.value,
      inputPricePerMillion: inputPrice.value,
      outputPricePerMillion: outputPrice.value,
      usePromptCache: cacheToggle.checked,
    };
  }

  function update() {
    const state = readState();
    const res = computeTokenComparison(state);

    const kpiCostEl = host.querySelector('[data-out="costSavingsPct"]');
    const kpiTokEl = host.querySelector('[data-out="tokenSavingsPct"]');

    if (res.baseline.cost > 0) {
      put('costSaved', fmtUsd(res.costSaved));
      put('costSavingsPct', `${res.costSaved >= 0 ? 'Save ' : 'Extra '}${fmtPct(Math.abs(res.costSavingsPct))}`);
      kpiCostEl.classList.toggle('is-saving', res.costSaved >= 0);
      kpiCostEl.classList.toggle('is-setup-heavy', res.costSaved < 0);
    } else {
      put('costSaved', '$0.00');
      put('costSavingsPct', 'Local / zero API price');
      kpiCostEl.classList.remove('is-setup-heavy');
      kpiCostEl.classList.add('is-saving');
    }

    put('tokensSaved', fmtInt(res.tokensSaved));
    put(
      'tokenSavingsPct',
      `${res.tokensSaved >= 0 ? 'Save ' : 'Extra '}${fmtPct(Math.abs(res.tokenSavingsPct))}`,
    );
    kpiTokEl.classList.toggle('is-saving', res.tokensSaved >= 0);
    kpiTokEl.classList.toggle('is-setup-heavy', res.tokensSaved < 0);

    put('breakEven', res.breakEvenAsset ? `Asset #${fmtInt(res.breakEvenAsset)}` : 'No break-even');
    put(
      'breakEvenNote',
      res.breakEvenAsset === 1
        ? 'Cheaper on the first asset'
        : res.breakEvenAsset
          ? `Setup pays off by #${fmtInt(res.breakEvenAsset)}`
          : 'Check per-asset inputs',
    );

    const maxTok = Math.max(1, res.baseline.totalTokens, res.lolly.totalTokens);
    const baseBar = host.querySelector('[data-bar="baseline"]');
    const lollyBar = host.querySelector('[data-bar="lolly"]');
    if (baseBar) baseBar.style.width = `${(res.baseline.totalTokens / maxTok) * 100}%`;
    if (lollyBar) lollyBar.style.width = `${(res.lolly.totalTokens / maxTok) * 100}%`;

    put('barBaseline', `${fmtInt(res.baseline.totalTokens)} tokens (${fmtUsd(res.baseline.cost)})`);
    put('barLolly', `${fmtInt(res.lolly.totalTokens)} tokens (${fmtUsd(res.lolly.cost)})`);

    put('baseInput', fmtInt(res.baseline.inputTokens));
    put('baseOutput', fmtInt(res.baseline.outputTokens));
    put('baseTotal', fmtInt(res.baseline.totalTokens));
    put('baseCost', fmtUsd(res.baseline.cost));
    put('baseUnit', fmtUsd(res.baseline.costPerAsset));

    put('lollyInput', fmtInt(res.lolly.inputTokens));
    put('lollyOutput', fmtInt(res.lolly.outputTokens));
    put('lollyTotal', fmtInt(res.lolly.totalTokens));
    put('lollyCost', fmtUsd(res.lolly.cost));
    put('lollyUnit', fmtUsd(res.lolly.costPerAsset));

    put('amort1Input', fmtInt(res.lolly.asset1Input));
    put('amort1Output', fmtInt(res.lolly.asset1Output));
    put('amort1Total', fmtInt(res.lolly.asset1Total));
    put('amortExtraLabel', res.lolly.extraAssets > 0 ? `Assets #2 to #${fmtInt(res.batchSize)}` : 'Assets #2 to #N (none)');
    put('amortExtraInput', fmtInt(res.lolly.extraInput));
    put('amortExtraOutput', fmtInt(res.lolly.extraOutput));
    put('amortExtraTotal', fmtInt(res.lolly.extraTotal));
    put(
      'amortSummary',
      res.zeroTokenBatchActive
        ? `Above asset #1, Lolly adds 0 model tokens per extra asset across ${fmtInt(res.lolly.extraAssets)} queued items.`
        : `Above asset #1, Lolly adds ${fmtInt(nonNeg(state.lollyExtraAssetInput) + nonNeg(state.lollyExtraAssetOutput))} tokens per extra asset.`,
    );

    renderAmortizationChart(chartSvg, state, res);
  }

  host.querySelectorAll('[name="assetType"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        applyAssetProfile(radio.value);
        update();
      }
    });
  });

  host.querySelectorAll('[name="batchPreset"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        batchNumber.value = radio.value;
        batchRange.value = String(Math.min(500, Number(radio.value)));
        update();
      }
    });
  });

  batchRange.addEventListener('input', () => {
    batchNumber.value = batchRange.value;
    syncBatchChips(batchRange.value);
    update();
  });

  batchNumber.addEventListener('input', () => {
    const val = Math.max(1, Math.min(10000, Math.round(nonNeg(batchNumber.value, 1))));
    batchRange.value = String(Math.min(500, val));
    syncBatchChips(val);
    update();
  });

  fullListToggle.addEventListener('change', () => {
    setupTokens.value = String(
      fullListToggle.checked
        ? BENCHMARK_SETUP.skillCore + BENCHMARK_SETUP.fullToolsList
        : scopedSetupValue,
    );
    update();
  });

  pricingSelect.addEventListener('change', () => {
    applyPricingPreset(pricingSelect.value);
    update();
  });

  [inputPrice, outputPrice].forEach((el) => {
    el.addEventListener('input', () => {
      pricingSelect.value = 'custom';
      update();
    });
  });

  [
    baselineInput,
    baselineOutput,
    retryTurns,
    setupTokens,
    firstInput,
    firstOutput,
    extraInput,
    extraOutput,
    cacheToggle,
  ].forEach((el) => {
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const socialRadio = host.querySelector('[name="assetType"][value="social"]');
      if (socialRadio) socialRadio.checked = true;
      fullListToggle.checked = false;
      cacheToggle.checked = true;
      batchNumber.value = '100';
      batchRange.value = '100';
      syncBatchChips(100);
      pricingSelect.value = 'balanced';
      applyPricingPreset('balanced');
      applyAssetProfile('social');
      update();
    });
  }

  applyAssetProfile(currentAsset);
  applyPricingPreset(pricingSelect.value);
  syncBatchChips(batchNumber.value);
  update();

  return { update, getState: readState };
}

if (typeof document !== 'undefined' && document.querySelector('[data-ltc]')) {
  mountTokenCalculator(document);
}
