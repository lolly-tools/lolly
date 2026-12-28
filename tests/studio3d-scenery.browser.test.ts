// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STUDIO_LANDSCAPES } from '@lolly-tools/core';
import { startStudioHarness, studioSkip } from './helpers/studio3d-browser.ts';

test(
  'outdoor scenes render without assets, close their loops and switch back to objects',
  {
    skip: studioSkip,
  },
  async (t) => {
    const harness = await startStudioHarness({ size: 224 });
    t.after(() => harness.close());
    const page = await harness.open();
    const scenes = new Set<string>();
    for (const landscape of STUDIO_LANDSCAPES) {
      const frame = await harness.render(page, {
        source: 'scenery',
        landscape,
        journey: 'glide',
        environment: 'image',
        modelAsset: { url: '/bad.glb' },
      });
      assert.equal(frame.state, 'ready');
      assert.equal(frame.reads, 0);
      assert.match(frame.info, /triangles/);
      assert.ok(new Set(frame.pixels).size > 80);
      scenes.add(frame.png);
      if ([
        'aerial', 'swell', 'glacier', 'swiss', 'austria', 'main-beach', 'sunshine', 'stuart',
        'berlaymont', 'timpanogos', 'data-centre', 'server-room', 'office', 'boardroom',
      ].includes(landscape)) {
        const loop = await page.evaluate(() => {
          const sample = (time: number) => window.studioTest!.sample(time);
          const start = sample(0);
          const mid = sample(0.32);
          return start !== mid && start === sample(1) && mid === sample(0.32);
        });
        assert.ok(loop, landscape);
      }
    }
    assert.equal(scenes.size, STUDIO_LANDSCAPES.length);
    const beach = {
      source: 'scenery',
      landscape: 'beach',
      journey: 'sweep',
      worldSeed: 31,
    };
    await harness.render(page, beach);
    const results = await page.evaluate(() => {
      const sample = (t: number) => window.studioTest!.sample(t);
      const first = sample(0),
        mid = sample(0.22),
        end = sample(1);
      return {
        seam: first === end,
        moving: first !== mid,
        repeat: mid === sample(0.22),
      };
    });
    assert.deepEqual(results, { seam: true, moving: true, repeat: true });
    // Rough sea normally pitches and rolls. With a fixed camera the same
    // waves play at zero and full travel, including across the loop seam.
    const locked = { ...beach, landscape: 'swell', journey: 'fixed' };
    const frames = async (travel: number) => {
      await harness.render(page, { ...locked, travel });
      return page.evaluate(() => [0, 0.18, 1].map(t => window.studioTest!.sample(t)));
    };
    const full = await frames(100);
    assert.ok(full[0] !== full[1] && full[0] === full[2]);
    assert.ok(JSON.stringify(full) === JSON.stringify(await frames(0)));
    const still = await harness.render(page, { ...beach, journey: 'still' });
    const preset = { ...beach, journey: 'still' };
    const art = await harness.render(page, {
      ...preset,
      shading: 'illustrated',
    });
    const duo = {
      ...preset,
      shading: 'duotone',
      shadeDark: '#000000',
      shadeLight: '#ffffff',
    };
    const mono = await harness.render(page, duo);
    const toned = await harness.render(page, { ...duo, shadeLight: '#ffa400' });
    assert.equal(new Set([still.png, art.png, mono.png, toned.png]).size, 4);
    for (let i = 0; i < mono.pixels.length; i += 4) {
      assert.equal(mono.pixels[i], mono.pixels[i + 1]);
      assert.equal(mono.pixels[i], mono.pixels[i + 2]);
    }
    const variation = await harness.render(page, {
      ...beach,
      journey: 'still',
      worldSeed: 32,
    });
    assert.ok(still.png !== variation.png);
    const badge = await harness.render(page, { source: 'primitive' });
    assert.ok(badge.reused && badge.state === 'ready' && !badge.info.includes('triangles'));
    const again = await harness.render(page, { ...beach, journey: 'still' });
    assert.ok(again.png === still.png);
    assert.deepEqual(harness.errors, []);
  }
);
