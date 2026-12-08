// SPDX-License-Identifier: MPL-2.0
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { aiPolicy } from '../../lib/ai-policy.ts';
import { resetOsAiFastpathCacheForTest } from '../../lib/os-ai-fastpath.ts';
import type { ProfileViewCtx } from './context.ts';
import {
  builtInDeviceAiGroupHtml, describeBuiltInDeviceAi, deviceAiOps, platformDisplayLabel,
} from './device-ai.ts';

afterEach(() => {
  aiPolicy.setManaged(false);
  resetOsAiFastpathCacheForTest();
});

test('describeBuiltInDeviceAi lists 0 MB everyday tasks for Apple, Android and Browser built-in AI', () => {
  const apple = describeBuiltInDeviceAi({
    caps: {
      platform: 'apple',
      reword: true,
      summarize: true,
      routeIntent: true,
      matte: true,
      ocr: true,
    },
  });
  assert.equal(apple.active, true);
  assert.equal(apple.heading, 'Built-in device AI (0 MB)');
  assert.equal(apple.platformLabel, 'Apple Intelligence & Vision');
  assert.equal(apple.badge, '0 MB · Ready now');
  assert.deepEqual(apple.tasks, [
    'Rewording and summaries',
    'Text reading (OCR)',
    'Background cutouts',
    'Tool intent matching',
  ]);
  assert.match(apple.lead, /Apple Intelligence & Vision.*0 MB downloaded/);

  const android = describeBuiltInDeviceAi({
    caps: {
      platform: 'android-aicore',
      reword: true,
      summarize: false,
      routeIntent: false,
      matte: true,
      ocr: true,
    },
  });
  assert.equal(android.active, true);
  assert.equal(android.platformLabel, 'Android AICore & ML Kit');
  assert.deepEqual(android.tasks, ['Rewording', 'Text reading (OCR)', 'Background cutouts']);

  const chrome = describeBuiltInDeviceAi({
    caps: {
      platform: 'chrome-builtin',
      reword: true,
      summarize: true,
      routeIntent: false,
      matte: false,
      ocr: false,
    },
  });
  assert.equal(chrome.active, true);
  assert.equal(chrome.platformLabel, 'Browser built-in AI');
  assert.deepEqual(chrome.tasks, ['Rewording and summaries']);
  assert.equal(platformDisplayLabel('none'), 'Downloadable packs');
});

test('describeBuiltInDeviceAi explains WebGPU offline model packs when no built-in model is active', () => {
  const webgpuFallback = describeBuiltInDeviceAi({
    caps: {
      platform: 'none',
      reword: false,
      summarize: false,
      routeIntent: false,
      matte: false,
      ocr: false,
    },
    webgpu: true,
  });
  assert.equal(webgpuFallback.active, false);
  assert.equal(webgpuFallback.policyBlocked, false);
  assert.equal(webgpuFallback.badge, 'Use packs below');
  assert.match(webgpuFallback.lead, /No built-in system AI model is active/);
  assert.match(webgpuFallback.detail, /Downloadable offline model packs below provide full on-device execution on this WebGPU device/);

  const generalFallback = describeBuiltInDeviceAi({
    caps: {
      platform: 'none',
      reword: false,
      summarize: false,
      routeIntent: false,
      matte: false,
      ocr: false,
    },
    webgpu: false,
  });
  assert.match(generalFallback.detail, /any WebGPU device/);
});

test('describeBuiltInDeviceAi respects partial and full managed AI policy restrictions', () => {
  const partial = describeBuiltInDeviceAi({
    caps: {
      platform: 'apple',
      reword: true,
      summarize: true,
      routeIntent: true,
      matte: true,
      ocr: true,
    },
    policy: { reword: false, ocr: true, matte: false, agents: false },
  });
  assert.equal(partial.active, true);
  assert.deepEqual(partial.tasks, ['Text reading (OCR)']);

  const blocked = describeBuiltInDeviceAi({
    caps: {
      platform: 'apple',
      reword: true,
      summarize: true,
      routeIntent: true,
      matte: true,
      ocr: true,
    },
    policy: { reword: false, ocr: false, matte: false, agents: false },
  });
  assert.equal(blocked.active, false);
  assert.equal(blocked.policyBlocked, true);
  assert.equal(blocked.badge, 'Disabled by policy');
  assert.deepEqual(blocked.tasks, []);
});

test('renderDeviceAiGroup and syncDeviceAi render the readout and update live when AI policy changes', async () => {
  const dom = new JSDOM('<!doctype html><body><div id="view"></div></body>');
  const viewEl = dom.window.document.getElementById('view')!;
  const globals = globalThis as typeof globalThis & { __LOLLY_OS_AI__?: unknown };
  globals.__LOLLY_OS_AI__ = {
    capabilities: { reword: true, summarize: true, routeIntent: false, matte: true, ocr: true },
  };
  try {
    const pv = { viewEl } as ProfileViewCtx;
    const ops = deviceAiOps(pv);
    viewEl.innerHTML = await ops.renderDeviceAiGroup();

    const group = viewEl.querySelector<HTMLDetailsElement>('#odl-device-ai')!;
    assert.ok(group);
    assert.equal(group.open, true);
    assert.equal(group.dataset.deviceAiPlatform, 'apple');
    assert.match(group.textContent ?? '', /Built-in device AI \(0 MB\)/);
    assert.match(group.textContent ?? '', /0 MB · Ready now/);
    assert.match(group.textContent ?? '', /Background cutouts/);

    aiPolicy.apply({ version: 1, enabled: true, capabilities: [], maxAgeSeconds: 60 });
    ops.syncDeviceAi();
    assert.match(group.textContent ?? '', /Disabled by policy/);
    assert.doesNotMatch(group.textContent ?? '', /Background cutouts/);

    const htmlNone = builtInDeviceAiGroupHtml(describeBuiltInDeviceAi({
      caps: { platform: 'none', reword: false, summarize: false, routeIntent: false, matte: false, ocr: false },
    }));
    assert.doesNotMatch(htmlNone, /\bopen\b/, 'stays collapsed by default when no built-in system AI is active');

    const offlineSrc = readFileSync(new URL('./offline.ts', import.meta.url), 'utf8');
    assert.match(offlineSrc, /pv\.deviceAi\.renderDeviceAiGroup\(\)/);
    assert.match(offlineSrc, /pv\.deviceAi\.syncDeviceAi\(\)/);
  } finally {
    delete globals.__LOLLY_OS_AI__;
  }
});
