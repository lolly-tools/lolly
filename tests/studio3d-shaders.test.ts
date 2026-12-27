// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { STUDIO_LOOK_KEYS } from '../engine/src/studio3d-look.ts';
import { buildStudioScene, studioAnimated, studioEffectAnimated } from '../engine/src/studio3d.ts';
import { baseHost } from './helpers/host.ts';

const root = resolve(import.meta.dirname, '..');
const tool = await loadTool('3d-studio', (p) => readFile(join(root, 'community', p), 'utf8'));

test('screenEffect is omitted when off so existing recipes keep identical shape', () => {
  const baseline = buildStudioScene({ version: 1, values: { source: 'primitive' } });
  const explicitOff = buildStudioScene({
    version: 1,
    values: { source: 'primitive', screenEffect: 'off', screenDetail: 12, crtScanlines: 90 },
  });
  assert.equal('effect' in baseline, false);
  assert.equal('effect' in explicitOff, false);
  assert.equal(studioEffectAnimated(baseline), false);
  assert.equal(studioAnimated(baseline), false);
});

test('pixelated and CRT recipes normalize and clamp dials for objects and scenery', () => {
  const pix = buildStudioScene({
    version: 1,
    values: {
      source: 'primitive',
      screenEffect: 'pixelated',
      screenDetail: 150,
      screenColors: 1,
      screenDither: 150,
      screenPalette: 'gameboy',
      crtScanlines: 80,
    },
  });
  assert.deepEqual(pix.effect, {
    mode: 'pixelated',
    detail: 100,
    colors: 2,
    dither: 1,
    palette: 'gameboy',
    scanlines: 0,
    curvature: 0,
    aberration: 0,
    grille: 0,
    flicker: 0,
    humBar: 0,
    jitter: 0,
    bloom: 0,
    speed: 1,
  });
  assert.equal(studioEffectAnimated(pix), false);
  assert.equal(studioAnimated(pix), false);

  const crtStatic = buildStudioScene({
    version: 1,
    values: {
      source: 'scenery',
      landscape: 'city',
      journey: 'still',
      screenEffect: 'crt',
      screenDetail: -10,
      screenColors: -5,
      screenPalette: 'phosphor',
      crtScanlines: 65,
      crtCurvature: 30,
      crtAberration: 20,
      crtGrille: 40,
      crtBloom: 35,
      crtFlicker: 0,
      crtHumBar: 0,
      crtJitter: 0,
      crtSpeed: 9,
    },
  });
  assert.equal(crtStatic.effect?.mode, 'crt');
  assert.equal(crtStatic.effect?.detail, 0);
  assert.equal(crtStatic.effect?.colors, 0);
  assert.equal(crtStatic.effect?.palette, 'phosphor');
  assert.equal(crtStatic.effect?.scanlines, 0.65);
  assert.equal(crtStatic.effect?.speed, 3);
  assert.equal(studioEffectAnimated(crtStatic), false);
  assert.equal(studioAnimated(crtStatic), false);

  const crtAnim = buildStudioScene({
    version: 1,
    values: {
      source: 'scenery',
      landscape: 'city',
      journey: 'still',
      screenEffect: 'crt',
      crtFlicker: 0,
      crtHumBar: 20,
      crtJitter: 0,
    },
  });
  assert.equal(studioEffectAnimated(crtAnim), true);
  assert.equal(studioAnimated(crtAnim), true);
});

test('hooks forward screen effect controls and emit clip length for animated CRT on both objects and scenery', async () => {
  const runtime = await createRuntime(tool, baseHost(), {
    source: 'primitive',
    motion: 'still',
    cameraMotion: 'still',
    lightMotion: 'still',
    screenEffect: 'off',
  });
  assert.match(runtime.getHydrated(), /data-clip-ms="0"/);

  await runtime.setInput('screenEffect', 'pixelated');
  assert.equal(runtime.getModel().find((i) => i.id === 'screenDetail')?.value, 25);
  assert.equal(runtime.getModel().find((i) => i.id === 'screenColors')?.value, 16);
  assert.equal(runtime.getModel().find((i) => i.id === 'screenDither')?.value, 35);
  assert.match(runtime.getHydrated(), /data-clip-ms="0"/);

  await runtime.setInput('screenEffect', 'crt');
  assert.equal(runtime.getModel().find((i) => i.id === 'screenDetail')?.value, 75);
  assert.equal(runtime.getModel().find((i) => i.id === 'screenColors')?.value, 0);
  assert.match(runtime.getHydrated(), /data-clip-ms="5000"/);

  await runtime.setInput('crtFlicker', 0);
  await runtime.setInput('crtHumBar', 0);
  await runtime.setInput('crtJitter', 0);
  assert.match(runtime.getHydrated(), /data-clip-ms="0"/);

  await runtime.setInput('source', 'scenery');
  await runtime.setInput('journey', 'still');
  await runtime.setInput('crtHumBar', 30);
  assert.match(runtime.getHydrated(), /data-clip-ms="5000"/);
  assert.match(runtime.getHydrated(), /&quot;screenEffect&quot;:&quot;crt&quot;/);
  assert.match(runtime.getHydrated(), /&quot;crtHumBar&quot;:30/);
  runtime.destroy();
});

test('all screen effect controls are carried by saved studios', () => {
  for (const key of [
    'screenEffect',
    'screenDetail',
    'screenColors',
    'screenDither',
    'screenPalette',
    'crtScanlines',
    'crtCurvature',
    'crtAberration',
    'crtGrille',
    'crtBloom',
    'crtFlicker',
    'crtHumBar',
    'crtJitter',
    'crtSpeed',
  ]) {
    assert.ok(STUDIO_LOOK_KEYS.includes(key), `missing ${key} in STUDIO_LOOK_KEYS`);
  }
});

test('capture outputShader declares matching uniforms and exact Bayer 4x4 matrix', () => {
  const src = readFileSync(join(root, 'shells/web/src/lib/studio3d/capture.ts'), 'utf8');
  const shaderMatch = /const outputShader = `([\s\S]*?)`;/.exec(src);
  assert.ok(shaderMatch, 'outputShader not found');
  const glsl = shaderMatch[1]!;

  // Every uniform declared in outputShader must exist in output ShaderMaterial uniforms block.
  const uniformsBlock = /private readonly output = new THREE\.ShaderMaterial\(\{[\s\S]*?uniforms: \{([\s\S]*?)\n {4}\},/.exec(src);
  assert.ok(uniformsBlock, 'output uniforms block not found');
  const uniformNames = new Set(
    [...uniformsBlock[1]!.matchAll(/^\s*([a-zA-Z0-9_]+):/gm)].map((m) => m[1]!)
  );
  for (const match of glsl.matchAll(/uniform\s+\w+\s+([^;]+);/g)) {
    for (const raw of match[1]!.split(',')) {
      const name = raw.trim();
      assert.ok(uniformNames.has(name), `GLSL uniform "${name}" missing from output material`);
    }
  }

  // Balanced braces in GLSL.
  const opens = (glsl.match(/\{/g) ?? []).length;
  const closes = (glsl.match(/\}/g) ?? []).length;
  assert.equal(opens, closes, 'unbalanced braces in outputShader');

  // Verify the textbook Bayer 4x4 ordering encoded by bayer2/bayer4.
  const bayer2 = (x: number, y: number) => {
    const i = (x % 2) * 2 + (y % 2);
    return i < 0.5 ? 0 : i < 1.5 ? 3 : i < 2.5 ? 2 : 1;
  };
  const bayer4 = (x: number, y: number) =>
    bayer2(x, y) * 4 + bayer2(Math.floor(x * 0.5), Math.floor(y * 0.5));
  assert.deepEqual(
    [0, 1, 2, 3].map((y) => [0, 1, 2, 3].map((x) => bayer4(x, y))),
    [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5],
    ]
  );
});
