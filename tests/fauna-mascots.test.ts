// SPDX-License-Identifier: MPL-2.0
/**
 * Fauna Mascots: eight animals, drawn flat or sculpted in 3D from the same skeleton.
 *
 * These drive the tool the way a person or an agent does and read the drawing back.
 * tests/fauna-mascots-3d.test.ts looks at the sculptures.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { createNodeHookExecutor } from '../packages/node-shell/src/hook-worker.ts';
import { bundledToolFiles, readLollyFile } from '../packages/node-shell/src/lolly-file.ts';
import { analyseIsolation } from '../packages/node-shell/src/tool-source-checks.ts';
import { createRuntime } from '../engine/src/index.ts';
import { svgLoopMs } from '../shells/web/src/lib/anim-detect.ts';
import { baseHost } from './helpers/host.ts';
import {
  ANIMALS, POSES, SMALL, checkLoop, checkPicture, defaults, dir, draw, field, fields, kit, model, open, options, parse, pictureOf, pixels, rim, source, tool, wave,
  type Drawn, type Values,
} from './helpers/fauna-mascots.ts';

// ── what is offered ──────────────────────────────────────────────────────────

test('the menus and the drawing code list the same things', () => {
  const { CAST, Rig, MOOD, Things, Marks, Motion } = kit;
  const real = (id: string): Set<string> => new Set(options(id).filter((v) => !['pose', 'none'].includes(v)));
  assert.deepEqual(new Set(ANIMALS), new Set(Object.keys(CAST)));
  assert.deepEqual(new Set(POSES), new Set(Object.keys(Rig.POSE)));
  assert.deepEqual(real('expression'), new Set(Object.keys(MOOD)));
  assert.deepEqual(real('prop'), new Set([...Object.keys(Things.HELD), ...Object.keys(Things.BOTH)]));
  assert.deepEqual(real('accent'), new Set(Object.keys(Marks.SETS)));
  for (const pose of Object.keys(Motion.AUTO)) assert.ok(options('motion').includes(Motion.AUTO[pose]), pose);
  for (const wear of real('wear')) assert.ok(svgOf(kit, wear) !== svgOf(kit, 'none'), wear);
});
function svgOf(from: any, wear: string): string {
  const { CAST, Page, Things } = from;
  const st = Page.stateOf({ ...defaults, wear, pose: 'idle' });
  const ground = Page.groundOf('transparent', { brand: '#be146d', on: '#fffdfa', surface: '#fff7ea', ink: '#202435' });
  return Page.flat(CAST.koala, st, { W: 800, H: 800, c: Things.tones('#be146d', '#fffdfa', false), ground, words: '', kind: 'speech', sign: '', face: 'Outfit', energy: 60, tag: 'a', title: '' });
}

test('every name an option answers to is unique within its menu', () => {
  for (const { id, options: list } of fields.filter((f) => f.options)) {
    const names = list!.flatMap((o) => [o.value, ...(o.aliases ?? [])]).map((n) => n.toLowerCase());
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], id);
  }
});

test('the sidebar opens with what everybody changes, and the colourway follows', () => {
  assert.deepEqual(fields.slice(0, 5).map((f) => f.id), ['animal', 'pose', 'medium', 'expression', 'motion']);
  assert.equal((tool.manifest.render as { themeChoicesAfter?: string }).themeChoicesAfter, 'expression');
});

test('the ibis has a tapered breast, a long level bill and a hinged lower jaw', async () => {
  const { Page, Rig, CAST, Figure, Sculpt } = kit;
  const bird = { animal: 'ibis', pose: 'idle' };
  const figure = (expression: string) => {
    const st = Page.stateOf({ ...defaults, ...bird, expression });
    const joints = Rig.solve(CAST.ibis, st);
    const shapes = Figure.build(joints, '');
    const bill = shapes.bill.map(({ p }: { p: number[][] }) => p.map((v) => Sculpt.into(joints.head, v)));
    return { bill, body: shapes.torso[0].p };
  };
  const { bill: [jaw, top], body } = figure('friendly');
  const { bill: [open] } = figure('joyful');
  const root = top[0], middle = top[Math.floor(top.length / 2)], end = top.at(-1);
  assert.ok(end[2] - root[2] > 2 * CAST.ibis.a, 'longer than the width of the head');
  assert.ok(root[1] - middle[1] < 0.25 * (root[1] - end[1]), 'most of the curve comes after halfway');
  assert.ok(open.at(-1)[1] < jaw.at(-1)[1] - 0.5);
  assert.ok(Math.hypot(...open[0].map((v: number, i: number) => v - jaw[0][i])) < 0.001);
  const width = Math.max(...body.map((p: number[]) => p[3]!));
  assert.ok(width > CAST.ibis.a && body[0][3] < width / 4 && body.at(-1)[3] < width * 0.7);
  const svg = await draw({ ...bird, motion: 'talk' });
  const page = parse(svg);
  for (const name of ['throat', 'plume', 'bill']) assert.ok(page.querySelector('g[id^="' + name + '-"] path'), name);
  assert.ok(page.querySelector('g[id^="bill-"] animateTransform[type="rotate"]'));
  assert.ok(checkLoop(svg, Number(defaults.loop), 'talking ibis') > 0);
});

test('a dancer raises an open hand, never a single finger', () => {
  const { ARM, POSE } = kit.Rig;
  for (const arm of POSE.dancing.a) assert.ok(['paw', 'open'].includes(ARM[arm].hand), arm);
});

// ── the flat drawing ─────────────────────────────────────────────────────────

test('a handoff changes only the requested field and reopens with identical artwork', async () => {
  for (const animal of ANIMALS) {
    const rt = await createRuntime(tool, baseHost(), { animal, ...wave });
    const first = rt.getHydrated();
    assert.equal(parse(first).querySelectorAll('[data-pose-pupil]').length, 2);
    assert.equal(svgLoopMs(first), 0);
    await rt.applyPatch({ pose: 'thumbs-up' });
    const second = rt.getHydrated();
    assert.ok(first !== second);
    const saved = Object.fromEntries(rt.getModel().map((f) => [f.id, f.value]));
    const next = await createRuntime(tool, baseHost(), saved);
    assert.ok(next.getHydrated() === second, `${animal} reopens as it was`);
    await next.applyPatch({ say: 'Thank you!' });
    const done = parse(next.getHydrated());
    assert.equal(done.querySelector('text')?.textContent, 'Thank you!');
    assert.equal(
      done.querySelector('[data-pose-joint]')?.outerHTML,
      parse(second).querySelector('[data-pose-joint]')?.outerHTML,
      `${animal}: new words leave the figure alone`,
    );
    const direct = await createRuntime(tool, baseHost(), { animal, pose: 'thumbs-up', expression: 'happy', say: 'Thank you!' });
    assert.ok(direct.getHydrated() === next.getHydrated());
  }
});

test('every animal draws every pose and every expression', async () => {
  const seen = new Set<string>();
  const [faces, framings] = [options('expression'), options('framing')];
  for (const [n, animal] of ANIMALS.entries()) {
    for (const [i, pose] of POSES.entries()) {
      const svg = await draw({ animal, pose });
      checkPicture(svg, `${animal} ${pose}`);
      seen.add(svg);
      // The closer framings, with the faces dealt out so each animal meets them all.
      const near = { animal, pose, expression: faces[(i + n) % faces.length], framing: framings[1 + ((i + n) % 2)], flip: i % 3 === 0 };
      checkPicture(await draw(near), JSON.stringify(near));
    }
  }
  assert.equal(seen.size, ANIMALS.length * POSES.length, 'no two of them are the same drawing');
});

test('everything to hold, wear and show around the animal draws, still and moving', async () => {
  const [props, wears, accents] = [options('prop'), options('wear'), options('accent')];
  for (const [n, animal] of ANIMALS.entries()) {
    // Each list runs at its own length, so the pairs differ from one animal to the next.
    for (let i = 0; i < 26; i++) {
      const v = { animal, prop: props[(i + n) % props.length], wear: wears[i % wears.length], accent: accents[(i + n) % accents.length] };
      const svg = await draw({ ...v, motion: options('motion')[1 + (i % 15)], loop: 2, signText: 'Hi', backdropStyle: i % 2 ? 'night' : 'transparent' });
      checkPicture(svg, JSON.stringify(v));
      checkLoop(svg, 2, JSON.stringify(v));
    }
  }
});

test('every motion is one closed loop from the still pose, and turning the animal round keeps its gaze', async () => {
  for (const animal of ['quokka', 'cavoodle', 'tako']) {
    for (const pose of ['waving', 'running', 'sleeping']) {
      for (const motion of options('motion')) {
        const svg = await draw({ animal, pose, motion, loop: 6 });
        const label = `${animal} ${pose} ${motion}`;
        const tracks = checkLoop(svg, 6, label);
        assert.equal(svgLoopMs(svg), motion === 'still' ? 0 : 6000, label);
        if (motion === 'still') assert.equal(tracks, 0, label);
        else assert.ok(tracks > 0, `${label} moves`);
      }
    }
  }
  const gaze = async (flip: boolean): Promise<string[]> =>
    parse(await draw({ ...wave, flip })).querySelector('[data-pose-gaze]')!.getAttribute('data-pose-gaze')!.split(' ');
  const [x, y] = [(await gaze(false)).map(Number), (await gaze(true)).map(Number)];
  assert.ok(x[2]! > 0 && y[2] === -x[2]! && y[3] === x[3], `${x} and ${y}`);
});

test('a drawing that moves says how long its loop is, and a still one says nothing', async () => {
  const length = async (v: Values): Promise<string | null> => parse(await draw(v)).documentElement.getAttribute('data-clip-ms');
  assert.equal(await length({ ...wave, motion: 'act', loop: 7 }), '7000');
  assert.equal(await length({ ...wave, loop: 7 }), null);
  assert.equal(await length({ ...wave, motion: 'act', medium: 'clay' }), null);
});

test('the tool also runs in isolation, where a tool that came in a file runs', async () => {
  assert.deepEqual(analyseIsolation(source).realmBound, []);
  const alone = await createRuntime(tool, baseHost(), wave, { hookExecutor: createNodeHookExecutor({ strict: true }) });
  try {
    assert.equal(alone.getHydrated(), (await createRuntime(tool, baseHost(), wave)).getHydrated());
  } finally {
    alone.destroy();
  }
});

test('tokens tint props, words stay words and stay outside the mirror', async () => {
  const render = async (colour: string): Promise<Document> => {
    const tokens = { resolve: async (path: string) => (path === '{color.semantic.primary}' ? colour : undefined) };
    const rt = await createRuntime(tool, baseHost({ tokens }), {
      animal: 'quoll',
      prop: 'lollipop',
      wear: 'cap',
      flip: true,
      say: '<script/> & friends',
    });
    return parse(rt.getHydrated());
  };
  const a = await render('#134576');
  const b = await render('#ef0672');
  assert.equal(a.querySelector('script'), null);
  const words = [...a.querySelectorAll('text')];
  assert.equal(words.map((t) => t.textContent).join(' '), '<script/> & friends');
  assert.ok(words.every((t) => !t.closest('[transform]')));
  assert.ok(a.querySelectorAll('[fill="#134576"]').length >= 2);
  assert.ok(b.querySelectorAll('[fill="#ef0672"]').length >= 2);
  assert.equal(b.querySelectorAll('[fill="#134576"]').length, 0);
  const coat = (d: Document): string[] => [...d.querySelectorAll(`[fill="${kit.CAST.quoll.fur}"]`)].map((n) => n.outerHTML);
  assert.ok(coat(a).length > 0);
  assert.deepEqual(coat(a), coat(b), 'an animal keeps its own coat');
});

test('nothing runs off the canvas, whatever its shape and however much there is to say', async () => {
  const long = 'A much longer thought that has to wrap over several lines before it fits beside anyone';
  const shapes = [[800, 800], [1600, 400], [400, 1600], [1200, 628], [1080, 1920]] as const;
  let n = 0;
  for (const animal of ANIMALS) {
    for (const pose of ['waving', 'jumping', 'running', 'sleeping', 'pointing', 'bowing']) {
      const [width, height] = shapes[n % shapes.length]!;
      const v = { animal, pose, say: ['', 'Hi', long, '你好，欢迎来到这里'][n % 4], bubble: options('bubble')[n % 3], flip: n % 2 === 0, motion: n % 5 ? 'still' : 'act', accent: n % 3 ? 'pose' : 'confetti', wear: n % 4 ? 'pose' : 'party-hat' };
      const shot = pixels(await draw(v, { width, height }), 240);
      assert.ok(Math.abs(shot.width / shot.height - width / height) < 0.05);
      assert.ok(rim(shot.data, shot.width, shot.height) <= 6, `${JSON.stringify(v)} on ${width} by ${height}`);
      n++;
    }
  }
});

test('a backdrop covers the canvas from edge to edge', async () => {
  for (const medium of ['vector', 'clay']) {
    const { data, width, height } = pixels(await draw({ medium, backdropStyle: 'brand' }, { width: 900, height: 300 }), 90);
    for (const i of [0, width - 1, (height - 1) * width, height * width - 1]) assert.equal(data[i * 4 + 3], 255, medium);
  }
});

test('a figure looks the other way as its own mirror image, in 2D and in 3D', async () => {
  for (const [animal, medium] of [['quoll', 'vector'], ['wallaby', 'clay'], ['tako', 'clay']] as const) {
    const [a, b] = [pixels(await draw({ animal, medium, pose: 'pointing' })), pixels(await draw({ animal, medium, pose: 'pointing', flip: true }))];
    let far = 0;
    for (let y = 0; y < a.height; y++) {
      for (let x = 0; x < a.width; x++) far += Math.abs(a.data[(y * a.width + x) * 4 + 3]! - b.data[(y * a.width + a.width - 1 - x) * 4 + 3]!);
    }
    assert.ok(far / (a.width * a.height) < 1.5, `${animal} ${medium}: ${far / (a.width * a.height)}`);
  }
});

test('Tako stands out from a backdrop in the same colour', async () => {
  const { Page } = kit;
  for (const brand of ['#033633', '#d70982', '#ffd24a', '#101010', '#f5f5f5']) {
    const tokens = { resolve: async (path: string) => (path === '{color.semantic.primary}' ? brand : undefined) };
    const mine = open({ tokens });
    const svg = async (backdropStyle: string): Promise<Document> =>
      parse(((await mine.onInit({ model: model({ animal: 'tako', backdropStyle }), canvasSize: SMALL })) as Drawn).drawing);
    assert.ok((await svg('transparent')).querySelectorAll(`[fill="${brand}"]`).length > 3, `${brand} is the coat`);
    const fill = kit.Page.groundOf('brand', { brand, on: '#ffffff', surface: '#fff7ea', ink: '#202435' }).fill as string;
    assert.ok(Page.apart(Page.clearOf(brand, fill), fill) >= 1.6, brand);
    const coats = [...(await svg('brand')).querySelectorAll('[data-pose-joint] [fill]')].map((n) => n.getAttribute('fill')!).filter((c) => /^#[\da-f]{6}$/i.test(c));
    assert.ok(coats.length > 0);
    assert.ok(coats.filter((c) => c === brand).length === 0, `${brand}: the coat changes`);
  }
});

test('something chosen to hold is seen, even by a figure that was asked to peek', async () => {
  for (const medium of ['vector', 'clay']) {
    const look = async (more: Values): Promise<string> => pictureOf(await draw({ medium, pose: 'waving', framing: 'peek', ...more })) || (await draw({ medium, pose: 'waving', framing: 'peek', ...more }));
    assert.ok((await look({})) !== (await look({ prop: 'lollipop' })), medium);
    assert.equal(await look({ prop: 'lollipop' }), await look({ prop: 'lollipop', framing: 'portrait' }), medium);
  }
});

test('values nobody expects still give a drawing', async () => {
  const odd = { ...Object.fromEntries(fields.map((f) => [f.id, 'nope'])), say: 42, orbit: 'left', elevation: 9000, headTilt: NaN, tail: 1e9, loop: -3, energy: 1e6, blink: -50 };
  for (const medium of ['vector', 'clay', 'nope']) {
    checkPicture(await draw({ ...odd, medium }), medium);
    checkPicture(await draw({ medium }, { width: 0, height: NaN }), `${medium} with no canvas size`);
  }
  for (const say of ['\u0000\u001f', '🐨 G’day', '   ', 'x'.repeat(4000)]) checkPicture(await draw({ say, prop: 'sign', signText: say }), JSON.stringify(say).slice(0, 20));
});

// ── the public guide ─────────────────────────────────────────────────────────

test('the guide shows what its links open and offers the same portable tool', () => {
  type Made = { file: string; inputs: Record<string, string>; identicalSvg?: boolean };
  const reader = new URL('../shells/web/public/examples/fauna-mascots/', import.meta.url);
  const archive = unzipSync(readFileSync(new URL('fauna-mascots.zip', reader)));
  const listed = (name: string): Made[] => JSON.parse(strFromU8(archive[name]!)) as Made[];
  const card = /!\[.+?\]\(\/examples\/fauna-mascots\/([\w.-]+)\) \*\*\[.+?\]\((https:\/\/lolly\.tools\/t\/fauna-mascots\?[^)]+)\)/g;
  const page = (name: string): string => readFileSync(new URL(`../docs/${name}`, import.meta.url), 'utf8');
  const cards = (name: string): Made[] =>
    [...page(name).matchAll(card)].map(([, file, address]) => ({ file: file!, inputs: Object.fromEntries(new URL(address!).searchParams) }));
  const guide = cards('fauna-mascots.md');

  // Each card, here and on What's new, was drawn from the choices in its link.
  const results = listed('results.json');
  const made = [...results, ...listed('pictures.json')];
  for (const { file, inputs } of [...guide, ...cards('whats-new.md')]) {
    assert.deepEqual(inputs, made.find((m) => m.file === file)?.inputs, file);
    assert.ok(readFileSync(new URL(file, reader)).equals(archive[file]!), file);
    // An option with a mistake in its name would quietly draw the usual one.
    for (const [id, value] of Object.entries(inputs)) {
      if (id !== '_themes') assert.ok(!field(id).options || options(id).includes(value), `${file}: ${id}=${value}`);
    }
  }

  // The handoff: six exports in order, the same file by both routes.
  const handoff = guide.filter(({ file }) => /^(?:koala|quoll)-\d+\.svg$/.test(file));
  assert.equal(handoff.length, 6);
  assert.deepEqual(handoff.map(({ file }) => file), results.map(({ file }) => file));
  assert.ok(results.every(({ identicalSvg }) => identicalSvg === true));

  // Tako takes one call in 2D, in 3D and in another colourway.
  const tako = guide.filter(({ file }) => file.startsWith('tako-')).map(({ inputs }) => inputs);
  assert.deepEqual(
    tako.map(({ animal, pose, medium, _themes }) => [animal, pose, medium, JSON.parse(_themes!)]),
    [['vector', 'spearmint'], ['clay', 'spearmint'], ['clay', 'spring']].map(([medium, colourway]) => ['tako', 'phone', medium, { '': 'dark', colourway }]),
  );

  // Everyone outside the handoff is shown both ways, and the page keeps up with the menus.
  const seen = new Set(guide.map(({ inputs }) => `${inputs.animal} ${inputs.medium ?? 'vector'}`));
  for (const animal of ANIMALS.filter((a) => !['koala', 'quoll'].includes(a))) {
    for (const medium of options('medium')) assert.ok(seen.has(`${animal} ${medium}`), `${animal} ${medium}`);
  }
  assert.ok(page('fauna-mascots.md').includes(`${POSES.length} poses and ${options('expression').length - 1} expressions`));
  assert.ok(page('fauna-mascots.md').includes(`Fauna Mascots ${tool.manifest.version} `));

  const files = bundledToolFiles(readLollyFile(archive['fauna-mascots.lolly']!, { allowTool: true }));
  assert.ok(files);
  assert.deepEqual([...files.keys()].sort(), ['hooks.js', 'icon.svg', 'template.html', 'tool.json']);
  for (const [name, bytes] of files) assert.ok(readFileSync(new URL(`fauna-mascots/${name}`, dir)).equals(bytes), name);
});
