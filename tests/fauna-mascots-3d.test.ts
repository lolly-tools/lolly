// SPDX-License-Identifier: MPL-2.0
/**
 * Fauna Mascots in 3D. The faults an artist sees first (a seam, a torn edge, a foot cut off by the frame)
 * only show in the shapes and the pixels, so these look there.
 *
 * Building a figure takes milliseconds and painting one at full size takes a second or more, so most of
 * these read the finished shapes, or paint them small.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createRuntime } from '../engine/src/index.ts';
import { baseHost } from './helpers/host.ts';
import {
  ANIMALS, POSES, SMALL, defaults, draw, kit, model, open, options, parse, pictureOf, rim, tool,
  type Drawn, type Values,
} from './helpers/fauna-mascots.ts';

type Point = [number, number, number];
interface Scene {
  g: { lo: Point; hi: Point }; m: unknown; mats: unknown; cam: unknown;
  win: { x: number; y: number; w: number; h: number };
  lay: { x: number; y: number; k: number }; spot: { x: number; y: number };
  one: number; hold: string;
}
interface Shot { data: Uint8ClampedArray; width: number; height: number }
function scene(v: Values, W = 800, H = 800): Scene {
  const { CAST, Draw, Page, Stage, Things } = kit;
  const all: Values = { ...defaults, medium: 'clay', ...v };
  const base = CAST[all.animal as string];
  const st = Page.stateOf(all);
  st.orbit = all.orbit;
  st.elevation = all.elevation;
  const q = { W, H, c: Things.tones('#be146d', '#fffdfa', false), words: all.say, kind: all.bubble };
  return Stage.scene(base.tako ? Draw.inBrand(base, '#be146d') : base, st, q) as Scene;
}
const paint = (s: Scene, size: number, more: Values = {}): Promise<Shot> =>
  kit.Studio.render(s.g, s.m, s.mats, s.cam, s.win, size, { shadow: true, light: 'studio', ink: '#1b2036', ...more });
/** Points on the skin of a figure, found by walking to it from places picked at random. */
function* skin(s: Scene, tries: number, seed = 7): Generator<{ p: Point; random: () => number }> {
  const { Sculpt } = kit;
  const map = (p: Point): number => Sculpt.map(...p);
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let n = 0; n < tries; n++) {
    const p = [0, 1, 2].map((i) => s.g.lo[i]! + random() * (s.g.hi[i]! - s.g.lo[i]!)) as Point;
    Sculpt.use(s.g, s.m);
    if (Math.abs(map(p)) > 1) continue;
    for (let k = 0; k < 4; k++) {
      const d = map(p);
      const up = p.map((_, i) => map(p.map((c, j) => (i === j ? c + 0.01 : c)) as Point) - d);
      const l = Math.hypot(...up) || 1;
      for (let i = 0; i < 3; i++) p[i]! -= (up[i]! / l) * d;
    }
    if (Math.abs(map(p)) < 0.03 && Sculpt.hit >= 0) yield { p, random };
  }
}

test('nothing is cut off a sculpted figure or its shadow, in any pose', async () => {
  for (const [n, animal] of ANIMALS.entries()) {
    // A third of the poses for each animal, dealt out so every pose is tried by at least two of them.
    for (const pose of POSES.filter((_, i) => (i + n) % 3 === 0)) {
      const { data, width, height } = await paint(scene({ animal, pose }), 16);
      assert.ok(rim(data, width, height) <= 6, `${animal} ${pose}: ${rim(data, width, height)}`);
    }
  }
});

test('nor from any side, whatever it holds or wears', async () => {
  const [props, wears] = [options('prop'), options('wear')];
  let i = 0;
  for (const animal of ANIMALS) {
    for (const [orbit, elevation] of [[-150, 40], [-80, -30], [60, 55], [180, 0]] as const) {
      const v = { animal, orbit, elevation, pose: POSES[(i * 11) % POSES.length], prop: props[i % props.length], wear: wears[i % wears.length], flip: i % 2 === 0 };
      const { data, width, height } = await paint(scene(v), 16);
      assert.ok(rim(data, width, height) <= 6, `${JSON.stringify(v)}: ${rim(data, width, height)}`);
      i++;
    }
  }
});

test('the skin has no seams', () => {
  // The painter only measures the shapes near a point. On the skin that has to agree with measuring all of them.
  let points = 0;
  for (const [i, animal] of ANIMALS.entries()) {
    for (const pose of ['idle', POSES[5 + i]!, POSES[17 + i]!]) {
      const s = scene({ animal, pose });
      kit.Sculpt.probe(s.m, (exact: (...p: Point) => number) => {
        for (const { p } of skin(s, 4000)) {
          points++;
          assert.ok(Math.abs(kit.Sculpt.map(...p) - exact(...p)) < 1e-3, `${animal} ${pose} at ${p.map((c) => c.toFixed(2))}`);
        }
      });
    }
  }
  assert.ok(points > 8000, `${points} points`);
});

test('the skin has no torn edges, even where a limb folds tight', () => {
  for (const animal of ANIMALS) {
    for (const pose of ['jumping', 'running', 'leaping', 'sneaking', 'seated', 'facepalm']) {
      const s = scene({ animal, pose });
      let torn = 0;
      for (const { p, random } of skin(s, 2500)) {
        // Walk a short way in small paces: the distance to the skin may change by a pace, never by a jump.
        const way = [random() - 0.5, random() - 0.5, random() - 0.5];
        const l = Math.hypot(...way);
        let was = kit.Sculpt.map(...p) as number;
        for (let k = 1; k <= 40; k++) {
          const d = kit.Sculpt.map(...p.map((c, i) => c + (way[i]! / l) * k * 0.005)) as number;
          if (Math.abs(d - was) > 0.02 && Math.abs(d) < 0.05) torn++;
          was = d;
        }
      }
      assert.ok(torn <= 1, `${animal} ${pose}: ${torn}`);
    }
  }
});

test('Tako keeps the phone and both arm handles in every colourway and in 3D', async () => {
  const look = async (primary: string, medium: string): Promise<string> => {
    const tokens = { resolve: async (path: string) => (path === '{color.semantic.primary}' ? primary : undefined) };
    const v = { animal: 'tako', pose: 'phone', medium };
    const svg = ((await open({ tokens }).onInit({ model: model(v), canvasSize: SMALL })) as Drawn).drawing;
    const arms = [...parse(svg).querySelectorAll('[data-pose-joint^="arm"]')].map((n) => n.getAttribute('data-pose-joint')!.split(' ')[0]);
    assert.deepEqual(new Set(arms), new Set(['armNearAngle', 'armFarAngle']), medium);
    return svg;
  };
  assert.ok(parse(await look('#033633', 'vector')).querySelectorAll('[fill="#033633"],[stroke="#033633"]').length >= 4);
  const read = async (svg: string): Promise<{ data: Buffer; info: { width: number; height: number } }> =>
    sharp(Buffer.from(pictureOf(svg), 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [green, pink] = [await read(await look('#033633', 'clay')), await read(await look('#d70982', 'clay'))];
  assert.deepEqual(green.info, pink.info);
  // The colour change shows in the head, the middle and the lower arms alike.
  const { width, height } = green.info;
  for (const [top, bottom] of [[0.1, 0.4], [0.5, 0.7], [0.75, 0.95]] as const) {
    let [solid, changed] = [0, 0];
    for (let i = Math.round(top * height) * width * 4; i < Math.round(bottom * height) * width * 4; i += 4) {
      if (green.data[i + 3]! < 250) continue;
      solid++;
      if (pink.data[i]! - green.data[i]! > 40) changed++;
    }
    assert.ok(changed > solid * 0.35, `${top}: ${changed} of ${solid}`);
  }
});

test('the 3D picture carries its handles, and none through the back of the head', async () => {
  const front = parse(await draw({ medium: 'clay', animal: 'wallaby' }));
  const root = front.querySelector('svg[data-pose-rig]')!;
  assert.equal(root.getAttribute('data-pose-live'), '');
  assert.equal(root.getAttribute('data-pose-orbit'), 'orbit elevation 0.45 0.35');
  const joints = [...front.querySelectorAll('[data-pose-joint]')].map((n) => n.getAttribute('data-pose-joint')!.split(' ')[0]);
  assert.deepEqual(joints, ['tail', 'headTilt', 'armNearAngle', 'armFarAngle']);
  assert.equal(front.querySelectorAll('[data-pose-gaze] [data-pose-pupil]').length, 2);
  const mirrored = parse(await draw({ medium: 'clay', animal: 'wallaby', flip: true }));
  assert.equal(mirrored.querySelector('[data-pose-orbit]')!.getAttribute('data-pose-orbit'), 'orbit elevation -0.45 0.35');
  const back = parse(await draw({ medium: 'clay', animal: 'wallaby', orbit: 180, prop: 'sign', signText: 'Hello' }));
  assert.equal(back.querySelectorAll('[data-pose-gaze],[data-pose-joint]').length, 0);
  assert.equal(back.querySelectorAll('text').length, 0, 'nor words through the back of a sign');
});

test('each open eye retains a pupil and a catchlight when turned', async () => {
  for (const [i, animal] of ANIMALS.entries()) {
    const orbit = i % 2 ? 24 : -22;
    const s = scene({ animal, pose: 'waving', expression: 'happy', orbit, elevation: orbit / 2 });
    const scale = 23 / s.one;
    const { data, width, height } = await paint(s, 23, { shadow: false });
    const eyes = parse(`<svg xmlns="http://www.w3.org/2000/svg">${s.hold}</svg>`).querySelectorAll('[data-pose-pupil] circle');
    assert.equal(eyes.length, 2, animal);
    // The rig locates each eye in artwork coordinates. Measure the painted
    // pixels inside that handle, well away from brows, fur and background.
    for (const circle of eyes) {
      const unit = (attr: string) => Number(circle.getAttribute(attr)) * s.lay.k;
      const cx = (unit('cx') + s.lay.x - s.spot.x) * scale;
      const cy = (unit('cy') + s.lay.y - s.spot.y) * scale;
      const radius = unit('r') * scale * 0.9;
      let dark = 0, glints = 0;
      for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(height, cy + radius); y++) {
        for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(width, cx + radius); x++) {
          if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > radius ** 2) continue;
          const p = (y * width + x) * 4;
          if (data[p + 3]! < 230) continue;
          const rgb = data.subarray(p, p + 3);
          if (Math.max(...rgb) < 96) dark++;
          if (Math.min(...rgb) > 228) glints++;
        }
      }
      assert.ok(dark > 0.12 * Math.PI * radius ** 2 && glints >= 3, `${animal} at ${orbit}: ${dark} dark pixels, ${glints} bright`);
    }
  }
});

test('the 3D lights change the shading without moving the drawing or leaking into 2D', async () => {
  const animal = 'ibis', pose = 'presenting';
  const art = (light: string, medium = 'clay') => draw({ animal, pose, light, medium });
  const studio = await art('studio');
  const soft = await art('soft');
  const drama = await art('drama');
  const faces = [studio, soft, drama].map(pictureOf);
  assert.ok(faces.every(Boolean));
  assert.equal(new Set(faces).size, 3);
  assert.equal(await art('unknown'), studio);
  assert.equal(await art('drama', 'vector'), await art('studio', 'vector'));
  const alpha = async (data: string) => sharp(Buffer.from(data, 'base64')).extractChannel('alpha').raw().toBuffer();
  assert.ok((await alpha(faces[0]!)).equals(await alpha(faces[2]!)), 'the same outline and ground shadow');
});

test('dramatic light faces the animal and stays on that side during a turn and in the live mesh', () => {
  const { CAST, Page, Stage, Studio, Things } = kit;
  const q = { W: 800, H: 800, c: Things.tones('#be146d', '#fffdfa', false), words: '', kind: 'speech' };
  for (const headTurn of [-35, 35]) {
    const st = Page.stateOf({ ...defaults, animal: 'koala', pose: 'idle', medium: 'clay', light: 'drama', headTurn });
    const mesh = Stage.figure(CAST.koala, st, q);
    const key = Studio.LIGHTS[mesh.light].key;
    assert.equal(Math.sign(key[0]), Math.sign(headTurn));
    for (const orbit of [-80, 80]) {
      const shot = Stage.scene(CAST.koala, { ...st, orbit, elevation: 8 }, q);
      assert.equal(shot.light, mesh.light);
    }
  }
});

test('the same 3D request draws the same bytes, and a new backdrop keeps the pixels', async () => {
  const mine = open();
  const [paintIt, sizes] = [mine.Studio.render, [] as number[]];
  mine.Studio.render = (...given: unknown[]) => {
    sizes.push(given[5] as number);
    return paintIt(...given);
  };
  const v = { medium: 'clay', animal: 'cavoodle', pose: 'celebrating', say: 'Yes' };
  const ask = async (more: Values = {}): Promise<string> =>
    ((await mine.onInput({ model: model({ ...v, ...more }), canvasSize: SMALL })) as Drawn).drawing;
  const first = await ask();
  assert.equal(first, await draw(v));
  assert.equal(sizes.length, 1);
  const night = await ask({ backdropStyle: 'night' });
  assert.equal(sizes.length, 1, 'nothing is painted again');
  assert.equal(pictureOf(night), pictureOf(first));
});

test('a quick look comes first and a newer request ends an older one', async () => {
  const mine = open({}, performance);
  const looks: string[] = [];
  const ask = (more: Values, report?: (d: Drawn) => void): Promise<Drawn | null> =>
    mine.onInput({ model: model({ medium: 'clay', animal: 'quokka', ...more }), canvasSize: { width: 800, height: 800 }, report });
  const old = ask({ orbit: 20 }, () => {});
  const next = ask({ orbit: 60 }, (d) => looks.push(pictureOf(d.drawing)));
  const same = ask({ orbit: 60, backdropStyle: 'tint' });
  assert.equal(await old, null, 'overtaken');
  const [a, b] = [pictureOf((await next)!.drawing), pictureOf((await same)!.drawing)];
  assert.equal(a, b, 'two requests for one picture share it');
  assert.ok(looks.length >= 2 && looks.every((l) => l && l !== a), 'the looks are not the finished picture');
});

test('a very slow machine makes a smaller picture in time, not none', async () => {
  const size = async (clock: unknown): Promise<number> => {
    const { drawing } = (await open({}, clock).onInit({ model: model({ medium: 'clay' }), canvasSize: { width: 800, height: 800 } })) as Drawn;
    return (await sharp(Buffer.from(pictureOf(drawing), 'base64')).metadata()).width!;
  };
  const slow = await size({ now: () => performance.now() * 25 });
  assert.ok(slow > 40 && slow < 900, String(slow));
});

test('in isolation a change is drawn inside the two seconds it gets', async () => {
  // Time moves on a little at every look at the clock, so each machine here is equally slow.
  let now = 0;
  const mine = open({}, { now: () => (now += 3) }, CompressionStream, null);
  const first = (await mine.onInput({ model: model({ medium: 'clay' }), canvasSize: { width: 800, height: 800 }, report: () => {} })) as Drawn;
  assert.ok(pictureOf(first.drawing));
  assert.ok(now < 2000, String(now));
});

test('the picture is packed the same way whatever the device offers', async () => {
  const pack = async (host: unknown, stream: unknown): Promise<Buffer> => {
    const { drawing } = (await open(host, { now: () => 0 }, stream).onInit({ model: model({ medium: 'clay', animal: 'koala' }), canvasSize: SMALL })) as Drawn;
    return sharp(Buffer.from(pictureOf(drawing), 'base64')).ensureAlpha().raw().toBuffer();
  };
  const encode = async (frame: { data: Uint8ClampedArray; width: number; height: number }) => ({
    bytes: await sharp(Buffer.from(frame.data), { raw: { width: frame.width, height: frame.height, channels: 4 } }).png().toBuffer(),
  });
  const here = await pack({}, CompressionStream);
  assert.ok(here.equals(await pack({ raster: { encode } }, null)), 'with the encoder of the app');
  assert.ok(here.equals(await pack({}, null)), 'and with neither');
});

test('3D through the real runtime, and back to the very same flat drawing', async (t) => {
  // The clock stands still, so a loaded machine cannot turn the full picture into the quicker one with its notice.
  t.mock.method(performance, 'now', () => 0);
  const canvas = { canvasSize: { width: 600, height: 300 } };
  const start = { animal: 'cat', pose: 'waving', say: 'Hello', backdropStyle: 'surface' };
  const flat = (await createRuntime(tool, baseHost(), start, canvas)).getHydrated();
  const rt = await createRuntime(tool, baseHost(), { ...start, medium: 'clay' }, canvas);
  await rt.whenSettled();
  const root = parse(rt.getHydrated()).querySelector('svg')!;
  assert.equal(root.getAttribute('viewBox'), '0 0 600 300');
  assert.match(root.querySelector('title')!.textContent!, /Black cat, waving - Hello/);
  assert.equal(root.querySelector('text')!.textContent, 'Hello', 'words stay live text over the picture');
  assert.ok(pictureOf(rt.getHydrated()).startsWith('iVBOR'));
  assert.deepEqual(rt.getNotices(), {});
  await rt.applyPatch({ medium: 'vector' });
  await rt.whenSettled();
  assert.equal(rt.getHydrated(), flat);
});
