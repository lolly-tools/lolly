// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { STUDIO_LANDSCAPES } from '@lolly-tools/core';
import { matchesShowIf } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { buildStudioScene, studioAnimated } from '../engine/src/studio3d.ts';
import { parseUrlState, serializeUrlState } from '../engine/src/url-mode.ts';
import { baseHost } from './helpers/host.ts';

const tool = await loadTool('3d-studio', (p) => readFile(join('community', p), 'utf8'));
const outdoor = {
  source: 'scenery',
  landscape: 'city',
  journey: 'sweep',
  duration: 6,
  worldSeed: 73,
  daylight: 'blue',
};
const hidden = {
  motion: 'turntable',
  lightMotion: 'orbit',
  cameraMotion: 'reveal',
  environment: 'image',
  materialMode: 'pair',
  projection: 'orthographic',
  camera: { azimuth: 93 },
};

test('Create comes first and the outdoor sidebar only shows controls that affect the scene', () => {
  const visible = (values: Record<string, unknown>) =>
    tool.manifest.inputs.filter((i) => matchesShowIf(i.showIf, values)).map((i) => i.id);
  const guided = { ...hidden, ...outdoor, shading: 'natural', controls: 'guided' };
  const ids = visible(guided);
  assert.deepEqual(ids, [
    'source',
    'landscape',
    'controls',
    'daylight',
    'shading',
    'photoStyle',
    'worldSeed',
    'sceneryLens',
    'sceneryVantage',
    'journey',
    'duration',
    'screenEffect',
  ]);
  const duo = visible({ ...guided, shading: 'duotone' });
  assert.deepEqual(
    duo.filter((id) => !ids.includes(id)),
    ['shadeDark', 'shadeLight']
  );
  assert.ok(!visible({ ...guided, shading: 'illustrated' }).includes('photoStyle'));
  assert.ok(!visible({ ...guided, journey: 'still' }).includes('duration'));
  const fixed = visible({ ...guided, controls: 'expert', journey: 'fixed' });
  assert.ok(fixed.includes('duration') && fixed.includes('sceneryCamera') && !fixed.includes('travel'));
  const expert = visible({
    ...guided,
    controls: 'expert',
    backdrop: 'image',
    depthOfField: true,
    atmosphere: true,
  });
  for (const id of ['travel', 'relief', 'mist', 'sceneryGrain', 'sceneryDof', 'sceneryCamera', 'exposure'])
    assert.ok(expert.includes(id));
  for (const id of [
    'camera',
    'modelAsset',
    'background',
    'environment',
    'lights',
    'floor',
    'colorA',
    'aperture',
    'backdropImage',
    'seed',
  ])
    assert.ok(!expert.includes(id));
  for (const source of ['artwork', 'model', 'primitive', 'text', 'arrangement', 'collection']) {
    const fields = visible({ source, controls: 'guided' });
    assert.equal(fields[0], 'source');
    assert.ok(!fields.includes('landscape'));
    assert.ok(fields.indexOf('materialMode') < fields.indexOf('camera'));
  }
});

test('scenery is portable and ignores inactive object motion, lens and missing environment assets', async () => {
  const runtime = await createRuntime(tool, baseHost(), {
    ...outdoor,
    ...hidden,
    shading: 'duotone',
    shadeDark: '#161216',
    shadeLight: '#abcdee',
    sceneryCamera: { azimuth: -12, fov: 51 },
  });
  const parsed = parseUrlState(serializeUrlState(runtime.getModel()), tool.manifest);
  const recipe = buildStudioScene({ version: 1, values: parsed.values });
  assert.equal(recipe.scenery?.landscape, 'city');
  assert.match(runtime.getHydrated(), /#abcdee/);
  assert.deepEqual(recipe.scenery?.inks, ['#161216', '#abcdee']);
  assert.equal(recipe.scenery?.seed, 73);
  assert.equal(recipe.camera.azimuth, -12);
  assert.equal(recipe.camera.projection, 'perspective');
  assert.equal(recipe.stage.output, 'scene');
  assert.ok(studioAnimated(recipe));
  assert.match(runtime.getHydrated(), /data-clip-ms="6000"/);
  await runtime.setInput('journey', 'fixed');
  const locked = parseUrlState(serializeUrlState(runtime.getModel()), tool.manifest);
  const fixed = buildStudioScene({ version: 1, values: locked.values });
  assert.equal(fixed.scenery?.move, 'fixed');
  assert.ok(studioAnimated(fixed));
  assert.match(runtime.getHydrated(), /data-clip-ms="6000"/);
  await runtime.setInput('journey', 'still');
  assert.match(runtime.getHydrated(), /data-clip-ms="0"/);
  await runtime.setInput('source', 'primitive');
  assert.equal(runtime.getModel().find((x) => x.id === 'motion')?.value, 'turntable');
  runtime.destroy();
});

test('invalid scenery input cannot raise geometry limits or trigger asset loading', () => {
  const scene = buildStudioScene({
    version: 1,
    values: {
      ...hidden,
      source: 'scenery',
      journey: 'unknown',
      landscape: 'unknown',
      worldSeed: 1e18,
      travel: -45,
      mist: 800,
      relief: Infinity,
    },
  });
  assert.deepEqual(scene.scenery, {
    seed: 999,
    shading: 'natural',
    landscape: 'beach',
    light: 'day',
    move: 'still',
    travel: 0,
    haze: 1,
    relief: 1,
  });
  assert.equal(studioAnimated(scene), false);
  assert.equal(scene.environment.url, '');
});

test('a fresh landscape uses no assets and restored file URLs stay out of the render marker', async () => {
  let reads = 0;
  const host = baseHost({
    assets: {
      get: async () => {
        reads++;
        return { url: 'blob:private-model' };
      },
    },
  });
  const fresh = await createRuntime(tool, host, outdoor);
  assert.equal(reads, 0);
  fresh.destroy();
  // The shared runtime resolves restored asset ids before handing the
  // model to any hook. No URL belongs in the generated scenery marker.
  const runtime = await createRuntime(tool, host, {
    ...outdoor,
    modelAsset: 'sample/model',
    artwork: 'sample/vector',
  });
  assert.doesNotMatch(runtime.getHydrated(), /private-model|sample\/model|sample\/vector/);
  assert.match(runtime.getHydrated(), /scenery/);
  runtime.destroy();
});

test('every landscape tile maps to a stable daylight recipe through URL mode', async () => {
  const picker = tool.manifest.inputs.find((field) => field.id === 'landscape')!;
  const tiles = picker.options!;
  assert.deepEqual(tiles.map(({ value }) => value).sort(), [...STUDIO_LANDSCAPES].sort());
  assert.equal(new Set(STUDIO_LANDSCAPES).size, STUDIO_LANDSCAPES.length);
  assert.equal(tiles.length, 41);
  for (const landscape of ['reef', 'abyss']) {
    assert.ok(!tiles.some(tile => tile.value === landscape));
    const saved = await createRuntime(tool, baseHost(), { source: 'scenery', landscape });
    assert.match(saved.getHydrated(), new RegExp(landscape));
    assert.equal(buildStudioScene({ version: 1, values: { source: 'scenery', landscape } }).scenery?.landscape, landscape);
    saved.destroy();
  }
  assert.ok(tiles.every((tile) => tile.group && tile.glyph));
  for (const [region, views] of Object.entries({
    Noosa: ['noosa', 'river', 'everglades', 'main-beach', 'sunshine'],
    Brisbane: ['city', 'southbank', 'riverside', 'wynnum', 'moreton-bay', 'paddington', 'red-hill'],
    Canada: ['linuxcaffe', 'calgary'],
    Europe: ['berlaymont'],
    Utah: ['timpanogos'],
    Indoors: ['data-centre', 'server-room', 'office', 'boardroom'],
  })) {
    for (const id of views) assert.equal(tiles.find((tile) => tile.value === id)?.group, region);
  }
  for (const landscape of STUDIO_LANDSCAPES) {
    const runtime = await createRuntime(tool, baseHost(), { source: 'scenery', landscape });
    const { values } = parseUrlState(serializeUrlState(runtime.getModel()), tool.manifest);
    const view = buildStudioScene({ version: 1, values });
    assert.equal(view.scenery?.light, 'day');
    assert.equal(view.scenery?.landscape, landscape);
    assert.match(runtime.getHydrated(), new RegExp(landscape));
    runtime.destroy();
  }
});
