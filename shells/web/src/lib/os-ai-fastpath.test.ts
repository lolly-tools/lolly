// SPDX-License-Identifier: MPL-2.0
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { aiPolicy } from './ai-policy.ts';
import {
  detectOsAiCapabilities,
  probeTauriOsAiCapabilities,
  resetOsAiFastpathCacheForTest,
  tryOsFastIntent,
  tryOsFastMatte,
  tryOsFastMatteFrame,
  tryOsFastOcr,
  tryOsFastReword,
  tryOsFastRouteIntent,
  tryOsFastTranscribe,
} from './os-ai-fastpath.ts';
import { runOcr } from './ocr.ts';
import { runMatte } from './matter.ts';

type TestGlobals = typeof globalThis & {
  __LOLLY_OS_AI__?: unknown;
  LollyOsAi?: unknown;
  __TAURI_INTERNALS__?: unknown;
  Rewriter?: unknown;
  Summarizer?: unknown;
  LanguageModel?: unknown;
  ai?: unknown;
};

const g = globalThis as TestGlobals;

afterEach(() => {
  delete g.__LOLLY_OS_AI__;
  delete g.LollyOsAi;
  delete g.__TAURI_INTERNALS__;
  delete g.Rewriter;
  delete g.Summarizer;
  delete g.LanguageModel;
  delete g.ai;
  aiPolicy.setManaged(false);
  resetOsAiFastpathCacheForTest();
});

test('detectOsAiCapabilities returns none when no native or browser builtin surface is present', async () => {
  assert.deepEqual(detectOsAiCapabilities(), {
    platform: 'none',
    reword: false,
    summarize: false,
    routeIntent: false,
    matte: false,
    ocr: false,
  });
  assert.equal(await tryOsFastReword('Shorten this sentence.'), null);
  assert.equal(await tryOsFastRouteIntent('Make a slide', { type: 'object' }), null);
  assert.equal(await tryOsFastOcr(new Uint8Array([1, 2, 3, 4])), null);
  assert.equal(await tryOsFastMatte(new Uint8Array([1, 2, 3, 4])), null);
});

test('Apple __LOLLY_OS_AI__ accelerates FoundationModels, Vision OCR and matte, and SpeechAnalyzer, and honours deterministic bypass', async () => {
  let ocrCalls = 0;
  let matteCalls = 0;
  g.__LOLLY_OS_AI__ = {
    reword: async (text: string) => [`Concise: ${text}`],
    summarize: async (text: string) => `Summary of ${text}`,
    routeIntent: async () => ({ purpose: 'promote', surface: 'social-square' }),
    ocr: async () => {
      ocrCalls++;
      return {
        text: 'Apple Vision line',
        lang: 'en',
        lines: [{ text: 'Apple Vision line', confidence: 0.99, box: { x: 0, y: 0, w: 80, h: 20 } }],
      };
    },
    matte: async () => ({
      width: 2,
      height: 1,
      data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]),
    }),
    transcribe: async () => 'Hello from SpeechAnalyzer',
  };

  assert.deepEqual(detectOsAiCapabilities(), {
    platform: 'apple',
    reword: true,
    summarize: true,
    routeIntent: true,
    matte: true,
    ocr: true,
  });

  assert.deepEqual(await tryOsFastReword('Original copy'), ['Concise: Original copy']);
  assert.deepEqual(await tryOsFastReword('Long article', { task: 'summarize' }), ['Summary of Long article']);
  assert.deepEqual(await tryOsFastRouteIntent('Make an ad', { type: 'object' }), {
    purpose: 'promote',
    surface: 'social-square',
  });
  assert.equal(await tryOsFastTranscribe(new Uint8Array([0, 1, 2])), 'Hello from SpeechAnalyzer');

  // Interactive runOcr and runMatte take the zero-byte Apple Vision fast path automatically.
  const frame = { width: 2, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 10, 20, 30, 255]) };
  const ocrOut = await runOcr(frame);
  assert.equal(ocrOut.text, 'Apple Vision line');
  assert.equal(ocrCalls, 1);

  const matteOut = await runMatte(frame, {}, { checkAbort() {} });
  assert.equal(matteOut.width, 2);
  assert.equal(matteOut.data[3], 255);
  assert.equal(matteOut.data[7], 0);
  matteCalls++;
  assert.equal(matteCalls, 1);

  // Deterministic mode bypasses every OS fast path cleanly so pinned ONNX weights run instead.
  assert.equal(await tryOsFastReword('Original copy', { deterministic: true }), null);
  assert.equal(await tryOsFastRouteIntent('Make an ad', { type: 'object' }, { deterministic: true }), null);
  assert.equal(await tryOsFastOcr(frame, { deterministic: true }), null);
  assert.equal(await tryOsFastMatte(frame, { deterministic: true }), null);
  assert.equal(await tryOsFastTranscribe(new Uint8Array([0, 1]), { deterministic: true }), null);
});

test('Pixel and Samsung Android LollyOsAi bridge parses JSON and base64 payloads for AICore and ML Kit', async () => {
  const alphaMask = Buffer.from([255, 0]).toString('base64');
  g.LollyOsAi = {
    capabilities: () => JSON.stringify({ reword: true, summarize: true, routeIntent: true, matte: true, ocr: true }),
    reword: (text: string) => JSON.stringify([`Gemini Nano: ${text}`]),
    routeIntent: () => '```json\n{"purpose":"announce","surface":"slide"}\n```',
    ocr: () => JSON.stringify({
      text: 'ML Kit v2 text',
      lang: 'en',
      lines: [{ text: 'ML Kit v2 text', confidence: 0.97, box: { x: 4, y: 6, w: 60, h: 14 } }],
    }),
    matte: () => alphaMask,
  };

  assert.deepEqual(detectOsAiCapabilities(), {
    platform: 'android-aicore',
    reword: true,
    summarize: true,
    routeIntent: true,
    matte: true,
    ocr: true,
  });

  assert.deepEqual(await tryOsFastReword('Draft copy'), ['Gemini Nano: Draft copy']);
  assert.deepEqual(await tryOsFastRouteIntent('Announce launch', { type: 'object' }), {
    purpose: 'announce',
    surface: 'slide',
  });

  const frame = { width: 2, height: 1, data: new Uint8ClampedArray([100, 150, 200, 255, 50, 60, 70, 255]) };
  const ocr = await tryOsFastOcr(frame);
  assert.equal(ocr?.text, 'ML Kit v2 text');

  // Single-channel ML Kit alpha mask composes onto source RGB pixels.
  const matte = await runMatte(frame, {}, { checkAbort() {} });
  assert.deepEqual([...matte.data], [100, 150, 200, 255, 50, 60, 70, 0]);
});

test('Chrome Built-in AI runs only when availability is available or readily, and skips downloadable models', async () => {
  let rewriterCreates = 0;
  let rewriterDestroyed = 0;
  let lmCreates = 0;

  // 1. Downloadable: must return null and NEVER call create() (no surprise multi-GB download).
  g.Rewriter = {
    availability: async () => 'downloadable',
    create: async () => {
      rewriterCreates++;
      return { rewrite: async () => 'Should not run' };
    },
  };
  g.LanguageModel = {
    availability: async () => 'after-download',
    create: async () => {
      lmCreates++;
      return { prompt: async () => '{"purpose":"promote"}' };
    },
  };

  assert.deepEqual(detectOsAiCapabilities(), {
    platform: 'chrome-builtin',
    reword: true,
    summarize: true,
    routeIntent: true,
    matte: false,
    ocr: false,
  });
  assert.equal(await tryOsFastReword('Do not download'), null);
  assert.equal(await tryOsFastRouteIntent('Do not download', { type: 'object' }), null);
  assert.equal(rewriterCreates, 0, 'Rewriter.create must not be called when downloadable');
  assert.equal(lmCreates, 0, 'LanguageModel.create must not be called when after-download');

  // 2. Available on device: creates session, runs, and destroys the session cleanly.
  g.Rewriter = {
    availability: async () => 'available',
    create: async () => {
      rewriterCreates++;
      return {
        rewrite: async (text: string) => `Rewritten: ${text}`,
        destroy: () => { rewriterDestroyed++; },
      };
    },
  };
  g.LanguageModel = {
    availability: async () => 'readily',
    create: async () => {
      lmCreates++;
      return {
        prompt: async () => '{"purpose":"invite","surface":"story"}',
      };
    },
  };

  assert.deepEqual(await tryOsFastReword('Hello team'), ['Rewritten: Hello team']);
  assert.equal(rewriterCreates, 1);
  assert.equal(rewriterDestroyed, 1);

  assert.deepEqual(await tryOsFastRouteIntent('Invite guests', { type: 'object' }), {
    purpose: 'invite',
    surface: 'story',
  });
  assert.equal(lmCreates, 1);
});

test('Tauri os_ai_capabilities probe caches capabilities and managed AI policy blocks disallowed fast paths', async () => {
  g.__TAURI_INTERNALS__ = {
    invoke: async (cmd: string) =>
      cmd === 'os_ai_capabilities'
        ? { platform: 'apple', reword: true, summarize: false, routeIntent: true, matte: true, ocr: true }
        : null,
  };
  const probed = await probeTauriOsAiCapabilities();
  assert.equal(probed?.platform, 'apple');
  assert.equal(detectOsAiCapabilities().ocr, true);

  g.__LOLLY_OS_AI__ = { reword: async () => ['Allowed'] };
  aiPolicy.apply({ version: 1, enabled: true, capabilities: ['speech'], maxAgeSeconds: 60 });
  assert.equal(await tryOsFastReword('Blocked by policy'), null);
});

test('Tauri IPC fallback invokes os_ai_reword, os_ai_summarize, os_ai_route_intent, os_ai_ocr and os_ai_matte on macOS', async () => {
  const invoked: Array<{ cmd: string; args: Record<string, unknown> | undefined }> = [];
  const alphaMask = Buffer.from([255, 0]).toString('base64');
  const pngOut = Buffer.from([137, 80, 78, 71]).toString('base64');

  g.__TAURI_INTERNALS__ = {
    invoke: async (cmd: string, args?: Record<string, unknown>) => {
      invoked.push({ cmd, args });
      switch (cmd) {
        case 'os_ai_capabilities':
          return { platform: 'apple', reword: true, summarize: true, routeIntent: true, matte: true, ocr: true };
        case 'os_ai_reword':
          return [`Mac rewrite (${String(args?.count)}): ${String(args?.text)}`];
        case 'os_ai_summarize':
          return `Mac summary: ${String(args?.text)}`;
        case 'os_ai_route_intent':
          return JSON.stringify({ purpose: 'present', surface: 'deck-16x9' });
        case 'os_ai_ocr':
          return {
            text: 'macOS Vision OCR',
            lang: 'en',
            lines: [
              {
                text: 'macOS Vision OCR',
                confidence: 0.98,
                box: { x: 12, y: 18, width: 140, height: 24 },
              },
            ],
          };
        case 'os_ai_matte':
          return typeof args?.width === 'number' ? alphaMask : pngOut;
        default:
          return null;
      }
    },
  };

  // Auto-probes os_ai_capabilities once on the first fast-path call when not pre-probed.
  assert.deepEqual(await tryOsFastReword('Polish headline', { count: 2 }), ['Mac rewrite (2): Polish headline']);
  assert.deepEqual(await tryOsFastReword('Long briefing note', { task: 'summarize' }), [
    'Mac summary: Long briefing note',
  ]);
  assert.deepEqual(await tryOsFastRouteIntent('Build a keynote deck', { type: 'object' }), {
    purpose: 'present',
    surface: 'deck-16x9',
  });
  assert.deepEqual(await tryOsFastIntent('Build a keynote deck', { type: 'object' }), {
    purpose: 'present',
    surface: 'deck-16x9',
  });

  const frame = { width: 2, height: 1, data: new Uint8ClampedArray([12, 34, 56, 255, 90, 80, 70, 255]) };
  const ocr = await tryOsFastOcr(frame, { singleLine: true, lang: 'en-US' });
  assert.equal(ocr?.text, 'macOS Vision OCR');
  assert.deepEqual(ocr?.lines[0]?.box, { x: 12, y: 18, w: 140, h: 24 });

  const matteFrame = await tryOsFastMatteFrame(frame, { maxEdge: 1024 });
  assert.ok(matteFrame);
  assert.deepEqual([...matteFrame.data], [12, 34, 56, 255, 90, 80, 70, 0]);

  const matteBytes = await tryOsFastMatte(new Uint8Array([1, 2, 3, 4]));
  assert.ok(matteBytes instanceof Uint8Array);
  assert.deepEqual([...matteBytes], [137, 80, 78, 71]);

  // Capabilities probe ran only once across all fast-path calls.
  assert.equal(invoked.filter((entry) => entry.cmd === 'os_ai_capabilities').length, 1);

  // Deterministic bypass skips Tauri IPC completely.
  const countBeforeDet = invoked.length;
  assert.equal(await tryOsFastReword('Polish headline', { deterministic: true }), null);
  assert.equal(await tryOsFastRouteIntent('Deck', { type: 'object' }, { deterministic: true }), null);
  assert.equal(await tryOsFastOcr(frame, { deterministic: true }), null);
  assert.equal(await tryOsFastMatte(frame, { deterministic: true }), null);
  assert.equal(invoked.length, countBeforeDet);

  // Managed AI policy blocks disallowed Tauri commands before IPC runs.
  aiPolicy.apply({ version: 1, enabled: true, capabilities: ['ocr'], maxAgeSeconds: 60 });
  const countBeforePolicy = invoked.length;
  assert.equal(await tryOsFastReword('Blocked rewrite'), null);
  assert.equal(await tryOsFastRouteIntent('Blocked intent', { type: 'object' }), null);
  assert.equal(await tryOsFastMatte(frame), null);
  assert.equal(invoked.length, countBeforePolicy);
  assert.equal((await tryOsFastOcr(frame))?.text, 'macOS Vision OCR');
});

test('Tauri IPC error fallback and non-Apple platform stubs degrade cleanly without throwing', async () => {
  let calls = 0;
  g.__TAURI_INTERNALS__ = {
    invoke: async (cmd: string) => {
      calls++;
      if (cmd === 'os_ai_capabilities') {
        return { platform: 'apple', reword: true, summarize: true, routeIntent: true, matte: true, ocr: true };
      }
      throw new Error(`native failure in ${cmd}`);
    },
  };

  assert.equal(await tryOsFastReword('Graceful fallback'), null);
  assert.equal(await tryOsFastReword('Graceful summary', { task: 'summarize' }), null);
  assert.equal(await tryOsFastRouteIntent('Graceful route', { type: 'object' }), null);
  assert.equal(await tryOsFastOcr(new Uint8Array([9, 8, 7])), null);
  assert.equal(await tryOsFastMatte(new Uint8Array([9, 8, 7])), null);
  assert.equal(calls, 6);

  // Linux/Windows desktop stub returning platform: 'none' never invokes os_ai_* commands.
  resetOsAiFastpathCacheForTest();
  const nonMacCalls: string[] = [];
  g.__TAURI_INTERNALS__ = {
    invoke: async (cmd: string) => {
      nonMacCalls.push(cmd);
      return { platform: 'none', reword: false, summarize: false, routeIntent: false, matte: false, ocr: false };
    },
  };
  assert.equal(await tryOsFastOcr(new Uint8Array([1, 2, 3])), null);
  assert.equal(await tryOsFastMatte(new Uint8Array([1, 2, 3])), null);
  assert.deepEqual(nonMacCalls, ['os_ai_capabilities']);
  assert.equal(detectOsAiCapabilities().platform, 'none');
});
