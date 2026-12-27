// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { startStudioHarness, studioSkip } from './helpers/studio3d-browser.ts';

const outDir = process.env.STUDIO3D_SHADER_DUMP || '';

test(
  'pixelated and CRT shaders compile, animate seamlessly and preserve cutout alpha',
  { skip: studioSkip },
  async (t) => {
    const harness = await startStudioHarness({ size: 320 });
    t.after(() => harness.close());
    const page = await harness.open();

    const baseCity = {
      source: 'scenery',
      landscape: 'city',
      daylight: 'blue',
      journey: 'still',
      worldSeed: 17,
    };

    const off = await harness.render(page, { ...baseCity, screenEffect: 'off' });
    assert.equal(off.state, 'ready');

    const pixelLow = await harness.render(page, {
      ...baseCity,
      screenEffect: 'pixelated',
      screenDetail: 15,
      screenColors: 16,
      screenDither: 35,
      screenPalette: 'full',
    });
    assert.equal(pixelLow.state, 'ready');
    assert.notEqual(pixelLow.png, off.png);

    const pixelHigh = await harness.render(page, {
      ...baseCity,
      screenEffect: 'pixelated',
      screenDetail: 65,
      screenColors: 16,
      screenDither: 35,
      screenPalette: 'full',
    });
    assert.equal(pixelHigh.state, 'ready');
    assert.notEqual(pixelHigh.png, pixelLow.png, 'detail / resolution slider must visibly change output');

    const gameboy = await harness.render(page, {
      ...baseCity,
      screenEffect: 'pixelated',
      screenDetail: 25,
      screenColors: 4,
      screenDither: 45,
      screenPalette: 'gameboy',
    });
    assert.equal(gameboy.state, 'ready');
    assert.notEqual(gameboy.png, pixelLow.png);

    const crtScene = {
      ...baseCity,
      screenEffect: 'crt',
      screenDetail: 75,
      screenColors: 0,
      screenDither: 0,
      screenPalette: 'full',
      crtScanlines: 60,
      crtCurvature: 35,
      crtAberration: 35,
      crtGrille: 30,
      crtBloom: 35,
      crtFlicker: 20,
      crtHumBar: 35,
      crtJitter: 18,
      crtSpeed: 1,
    };
    const crt = await harness.render(page, crtScene);
    assert.equal(crt.state, 'ready');
    assert.notEqual(crt.png, off.png);

    const loop = await page.evaluate(() => {
      const sample = (time: number) => window.studioTest!.sample(time);
      const t0 = sample(0);
      const tMid = sample(0.37);
      const t1 = sample(1);
      return {
        seam: t0 === t1,
        animated: t0 !== tMid,
        deterministic: tMid === sample(0.37),
        tMid,
      };
    });
    assert.equal(loop.seam, true, 'CRT loop must close seamlessly at time 0 and 1');
    assert.equal(loop.animated, true, 'CRT frame must animate over the loop');
    assert.equal(loop.deterministic, true, 'CRT frame must be deterministic for a given time');

    // Static CRT (flicker/humBar/jitter all 0) must not animate.
    await harness.render(page, { ...crtScene, crtFlicker: 0, crtHumBar: 0, crtJitter: 0 });
    const staticCheck = await page.evaluate(() => {
      const sample = (time: number) => window.studioTest!.sample(time);
      return sample(0) === sample(0.41);
    });
    assert.equal(staticCheck, true, 'CRT with animation dials at 0 must stay static');

    // Object transparent cutout with CRT must keep corners transparent (alpha === 0).
    const objCutout = await harness.render(page, {
      source: 'primitive',
      primitive: 'torus',
      outputMode: 'object',
      studio: 'electric',
      motion: 'still',
      screenEffect: 'crt',
      screenDetail: 75,
      crtScanlines: 55,
      crtCurvature: 35,
      crtAberration: 35,
      crtGrille: 25,
      crtBloom: 30,
      crtFlicker: 15,
      crtHumBar: 25,
      crtJitter: 10,
      crtSpeed: 1,
    });
    assert.equal(objCutout.state, 'ready');
    // Top-left corner pixel alpha must stay 0 (transparent cutout, no opaque bezel box).
    assert.equal(objCutout.pixels[3], 0, 'transparent cutout corner must remain transparent');

    // Ensure no WebGL or shader errors.
    assert.deepEqual(harness.errors, []);

    if (outDir) {
      const dump = (name: string, dataUrl: string) =>
        writeFileSync(join(outDir, name), Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
      dump('01-off.png', off.png);
      dump('02-pixelated-low.png', pixelLow.png);
      dump('02b-pixelated-high.png', pixelHigh.png);
      dump('03-gameboy.png', gameboy.png);
      dump('04-crt-t0.png', crt.png);
      dump('05-crt-tMid.png', loop.tMid);
      dump('06-object-cutout-crt.png', objCutout.png);
    }
  }
);
