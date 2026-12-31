// SPDX-License-Identifier: MPL-2.0
/**
 * Logo in Motion (community/logo-motion): where the logo goes, which version it is, and
 * that nothing ever changes the artwork, whole or piece by piece.
 *
 * The hook works the frame out as plain rectangles, so it can be checked without a browser.
 * How the words fit their place needs a real browser and is not covered here.
 *
 * Run with: node --test tests/logo-motion.test.ts
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { makeGeomApi } from '../engine/src/geom-api.ts';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const root = new URL('../community/', import.meta.url);
const read = (path: string): Promise<string> => readFile(new URL(path, root), 'utf8');
const tool = await loadTool('logo-motion', read);
const source = await read('logo-motion/hooks.js');

interface Box { x: number; y: number; w: number; h: number; on?: string; fill?: string }
interface Frame { blocks: Box[]; pic: Box | null; wash: boolean; logos: Box; other: Box | null; line: Box | null; link: Box | null }
interface Theme { lead: string; onLead: string; partner: string; surface: string; text: string }
interface Has { line: boolean; link: boolean; pic: boolean; paper: string }
type Palette = { ground: string; one: string; two: string; three: string };
interface Piece { symbol: boolean; paths: { d: string; fill: string; rule: string; opacity: number }[] }
interface Sizes { side: number; heights: number[]; widths: number[]; gap: number }
const kit = new Function('host', `${source}\n;return { frame, palette, contrast, inkOn, groupSizes, washStrength, piecesOf };`)({ geom: makeGeomApi() }) as {
  frame(piece: string, arrangement: string, w: number, h: number, p: Palette, has: Has): Frame;
  palette(ground: string, t: Theme): Palette;
  contrast(a: string, b: string): number;
  inkOn(ground: string, t: Theme): string;
  groupSizes(items: { aspect: number }[], cell: { w: number; h: number }, stacked: boolean, clear: number, minPx: number): Sizes;
  washStrength(ground: string, ink: string): number;
  piecesOf(svg: string): { viewBox: string; pieces: Piece[] } | null;
};

const BRANDS: Record<string, Theme> = {
  pine: { lead: '#04372f', onLead: '#ffffff', partner: '#00875a', surface: '#ffffff', text: '#0b1419' },
  green: { lead: '#30ba78', onLead: '#0c322c', partner: '#192072', surface: '#ffffff', text: '#0c322c' },
  yellow: { lead: '#ffd400', onLead: '#111111', partner: '#e4002b', surface: '#fffdf5', text: '#111111' },
  dark: { lead: '#ff5c8a', onLead: '#1a0710', partner: '#7c5cff', surface: '#0e0f13', text: '#f4f4f6' },
  grey: { lead: '#777777', onLead: '#ffffff', partner: '#777777', surface: '#ffffff', text: '#222222' },
  pale: { lead: '#f3efe6', onLead: '#2b2620', partner: '#e8dfcc', surface: '#ffffff', text: '#2b2620' },
};
const GROUNDS = ['paper', 'tint', 'lead', 'ink'];
const SIZES: [number, number][] = [[1920, 1080], [1200, 1200], [1080, 1350], [1080, 1920], [1500, 500], [640, 360]];
const meets = (a: Box, b: Box): boolean => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

function* frames(p: Palette): Generator<{ label: string; w: number; h: number; f: Frame }> {
  for (const piece of ['logo', 'endcard', 'partner']) for (const arrangement of ['fields', 'centre', 'corner', 'split']) for (const [w, h] of SIZES) {
    for (let bits = 0; bits < 8; bits++) {
      const has: Has = { pic: !!(bits & 1), line: piece !== 'logo' && !!(bits & 2), link: piece !== 'logo' && !!(bits & 4), paper: '#ffffff' };
      yield { label: `${piece} ${arrangement} ${w}x${h}${has.pic ? ' picture' : ''}${has.line ? ' line' : ''}${has.link ? ' link' : ''}`, w, h, f: kit.frame(piece, arrangement, w, h, p, has) };
    }
  }
}

test('logos and words stay on the page, apart, on the colour they were chosen for', () => {
  const p: Palette = { ground: 'ground', one: 'one', two: 'two', three: 'three' };
  const faults: string[] = [];
  let checked = 0;
  for (const { label, w, h, f } of frames(p)) {
    checked++;
    const parts = (['logos', 'other', 'line', 'link'] as const).flatMap((k) => (f[k] ? [[k, f[k]] as const] : []));
    for (const [id, b] of parts) {
      if (![b.x, b.y, b.w, b.h].every(Number.isFinite)) faults.push(`${label}: ${id} is not a number`);
      if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > w + 0.5 || b.y + b.h > h + 0.5) faults.push(`${label}: ${id} leaves the page`);
      if (b.w < Math.min(w, h) * 0.12 || b.h < Math.min(w, h) * 0.04) faults.push(`${label}: ${id} has no room (${Math.round(b.w)}x${Math.round(b.h)})`);
      // The last colour painted under the part decides, as it does on the page.
      const under = [...f.blocks, ...(f.pic && !f.wash ? [{ ...f.pic, fill: 'picture' }] : [])].filter((x) => meets(x, b));
      const on = under.at(-1);
      if ((on?.fill ?? 'ground') !== b.on) faults.push(`${label}: ${id} chosen for ${b.on}, sits on ${on?.fill ?? 'ground'}`);
      if (on && (b.x < on.x - 0.5 || b.y < on.y - 0.5 || b.x + b.w > on.x + on.w + 0.5 || b.y + b.h > on.y + on.h + 0.5)) faults.push(`${label}: ${id} crosses the edge of a block`);
    }
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (meets(parts[i]![1], parts[j]![1])) faults.push(`${label}: ${parts[i]![0]} over ${parts[j]![0]}`);
  }
  assert.ok(checked >= 500, `${checked} frames checked`);
  assert.deepEqual([...new Set(faults)].slice(0, 25), [], `${faults.length} faults`);
});

test('every block can be seen and every word reads, for very different brands', () => {
  const faults: string[] = [];
  for (const [brand, t] of Object.entries(BRANDS)) for (const ground of GROUNDS) {
    const p = kit.palette(ground, t);
    for (const [name, colour] of Object.entries(p)) if (kit.contrast(kit.inkOn(colour, t), colour) < 4.4) faults.push(`${brand} ${ground}: words on ${name}`);
    for (const name of ['one', 'two', 'three'] as const) if (kit.contrast(p[name], p.ground) < 1.15) faults.push(`${brand} ${ground}: ${name} vanishes`);
    const ink = kit.inkOn(p.ground, t), wash = kit.washStrength(p.ground, ink);
    assert.ok(wash >= 0.5 && wash <= 0.94, `${brand} ${ground}: ${wash}`);
  }
  assert.deepEqual(faults, []);
});

test('logos keep their proportions, share one weight and keep their clear space', () => {
  for (const aspects of [[1], [5, 1], [1, 4, 2.4], [0.6, 7], [3, 3, 3, 3, 3, 3]]) for (const cell of [{ w: 1200, h: 300 }, { w: 500, h: 900 }]) for (const clear of [0.25, 0.5, 1]) {
    const stacked = aspects.length > 1 && cell.h > cell.w * 0.9;
    const s = kit.groupSizes(aspects.map((aspect) => ({ aspect })), cell, stacked, clear, 0);
    aspects.forEach((a, i) => {
      assert.ok(Math.abs(s.widths[i]! / s.heights[i]! - a) < 1e-9, `aspect ${a}`);
      assert.ok(Math.abs(s.widths[i]! * s.heights[i]! - s.side ** 2) < 1e-6, 'the same area each');
      assert.ok(s.widths[i]! <= cell.w + 1e-6 && s.heights[i]! <= cell.h + 1e-6);
    });
    const along = (stacked ? s.heights : s.widths).reduce((n, x) => n + x, 0) + s.gap * (aspects.length - 1);
    assert.ok(along <= (stacked ? cell.h : cell.w) + 1e-6, `${aspects} fits`);
    if (aspects.length > 1 && Math.max(...aspects.map((a) => 1 / Math.sqrt(a))) <= 1.1) assert.ok(s.gap >= clear * 2 * Math.max(...s.heights) - 1e-6, 'clear space on both sides of the gap');
  }
});

const SVG = (w: number, h: number): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path d="M0 0h${w}v${h}H0z"/></svg>`).toString('base64')}`;

/** Every logo box on the page, in px of a canvas `W` by `H`. */
function boxes(html: string, W = 1920, H = 1080): { w: number; h: number }[] {
  const out: { w: number; h: number }[] = [];
  for (const g of html.split('class="lg-group" style="').slice(1)) {
    const cell = /width:([\d.]+)%;height:([\d.]+)%/.exec(g)!;
    for (const m of g.matchAll(/class="lg-mark" style="width:([\d.]+)%;height:([\d.]+)%"/g)) out.push({ w: Number(cell[1]) * Number(m[1]) * W / 1e4, h: Number(cell[2]) * Number(m[2]) * H / 1e4 });
  }
  return out;
}

/** A design system that declares every logo version, so the test can read which one was used. */
const themed = (marks?: object, art = SVG): ReturnType<typeof baseHost> => {
  const host = baseHost();
  const logo: Record<string, unknown> = {};
  for (const shape of ['horizontal', 'vertical']) for (const ink of ['primary', 'mono']) for (const side of ['', '-reverse']) logo[`${shape}-${ink}${side}`] = { $type: 'asset', $value: `logo/${shape}-${ink}${side}` };
  const document = {
    ...(marks ? { $extensions: { 'com.suse.lolly': { marks: { default: marks } } } } : {}),
    color: { semantic: { $type: 'color', primary: { $value: '#04372f' }, 'on-primary': { $value: '#ffffff' }, secondary: { $value: '#00875a' }, surface: { $value: '#ffffff' }, text: { $value: '#0b1419' } } },
    asset: { logo },
  };
  const set = createTokenSet(document);
  return {
    ...host,
    geom: makeGeomApi(),
    tokens: { ...host.tokens, resolve: async (ref: string) => set.resolve(ref), snapshot: async () => ({ document }) },
    assets: { ...host.assets, get: async (id: string) => (id.startsWith('logo/') ? { id, type: 'vector', format: 'svg', url: `${art(id.includes('vertical') ? 100 : 400, 100)}#${id.slice(5)}` } : null), bytes: async (url: string) => new Uint8Array(Buffer.from(url.split(',')[1]!.split('#')[0]!, 'base64')) },
  } as unknown as ReturnType<typeof baseHost>;
};

async function hydrate(values: Record<string, unknown>, marks?: object, art = SVG): Promise<string> {
  const runtime = await createRuntime(tool, themed(marks, art), values as Record<string, InputValue>);
  const html = runtime.getHydrated();
  runtime.destroy();
  return html;
}
const used = (html: string): string => /#((?:horizontal|vertical)-[a-z-]+)"/.exec(html)?.[1] ?? 'none';

test('the version of the logo follows the colour under it', async () => {
  assert.equal(used(await hydrate({ arrangement: 'centre', ground: 'paper' })), 'horizontal-primary');
  assert.equal(used(await hydrate({ arrangement: 'centre', ground: 'ink' })), 'horizontal-primary-reverse');
  assert.equal(used(await hydrate({ arrangement: 'centre', ground: 'lead' })), 'horizontal-mono-reverse', 'one ink where the lead colour would sit on itself');
  assert.equal(used(await hydrate({ arrangement: 'centre', ground: 'lead' }, { treatments: ['colour', 'reverse'] })), 'horizontal-primary-reverse', 'unless the design system does not allow one ink');
  assert.equal(used(await hydrate({ arrangement: 'centre', ground: 'paper', logoShape: 'upright' })), 'vertical-primary');
  assert.equal(used(await hydrate({ piece: 'icon', ground: 'lead' })), 'vertical-mono-reverse', 'an icon takes the upright logo');
});

test('the artwork keeps its proportions and its colours, moving or still', async () => {
  const css = await read('logo-motion/styles.css');
  for (const arrive of ['none', 'fade', 'rise', 'uncover', 'pass', 'build', 'pop']) for (const arrangement of ['fields', 'centre', 'corner', 'split']) {
    const html = await hydrate({ arrive, arrangement, ground: 'tint' });
    const [box] = boxes(html);
    assert.ok(box, `${arrive} ${arrangement}`);
    const aspect = box.w / box.h;
    assert.ok(Math.abs(aspect - (used(html).startsWith('vertical') ? 1 : 4)) < 0.02, `${arrive} ${arrangement}: ${aspect}`);
  }
  // No recolouring, skewing or one-sided stretch anywhere in the tool. Only a letter that
  // pops up turns, and it lands upright at its own size.
  assert.doesNotMatch(css, /filter:|mix-blend|skew|scale[XY]\(|scale\([^)]*,/);
  const tip = /@keyframes lg-tip \{[\s\S]*?\n\}/.exec(css)![0];
  assert.doesNotMatch(css.replace(tip, ''), /rotate\(/);
  assert.match(tip, /100% \{ transform: translateY\(50%\) rotate\(0deg\) scale\(1\) translateY\(-50%\); \}/);
  assert.match(css, /@keyframes lg-pop \{[\s\S]*?100% \{ transform: scale\(1\); \}/);
});

const svg = (body: string, viewBox = '0 0 400 100'): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;
/** Every curve of a path as absolute numbers, one string for each outline, in a fixed order. */
const outlines = (d: string): string[] => {
  const read = makeGeomApi().parse(d);
  assert.ok(read.ok, d);
  return read.value.map((c) => JSON.stringify(c, (_, v) => (typeof v === 'number' ? Math.round(v * 1e3) / 1e3 + 0 : v))).sort();
};

test('the shapes of a logo are cut apart without moving a curve', async () => {
  const demo = await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/logo/horizontal.svg', import.meta.url), 'utf8');
  const cases: Record<string, string> = {
    'the Lolly wordmark': /\sd="([^"]+)"/.exec(demo)![1]!,
    'relative starts, one after a close': 'm10 10h20v20h-20zm40 0h20v20h-20zm40 5l10 0 0 10z',
    'more points after a move': 'M10 10 30 10 30 30Zm60 0 20 0 0 20z',
    'arcs with packed flags': 'M10 50a20 20 0 1140 0 20 20 0 01-40 0zM100 50a20 20 0 10 40 0a20 20 0 10-40 0z',
    'short curves and exponents': 'M10 10c5-5 10 0 15 5s5 1.5e1 0 15q-5 5-10 0t-5-20zM80 10C85 5 90 10 95 15S100 30 95 30Q90 35 85 30T80 10z',
    'a shape that goes on after a close': 'M10 10h20v20zM90 10h20v20zl-30 5v9z',
  };
  for (const [label, d] of Object.entries(cases)) {
    const cut = kit.piecesOf(svg(`<path fill="#123456" d="${d}"/>`));
    assert.ok(cut && cut.pieces.length > 1, `${label} has pieces`);
    assert.deepEqual(cut.pieces.flatMap((p) => p.paths.flatMap((x) => outlines(x.d))).sort(), outlines(d), label);
    assert.ok(cut.pieces.every((p) => p.paths.every((x) => x.fill === '#123456')), label);
  }
  assert.equal(kit.piecesOf(demo)!.pieces.length, 5, 'one for each letter, the o with its counter');
});

test('what belongs together moves together, the symbol first and then as it reads', () => {
  const box = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}z`;
  const starts = (body: string): string[] => kit.piecesOf(svg(body))!.pieces.map((p) => (p.symbol ? 'symbol ' : '') + p.paths.map((x) => x.d.split('h')[0]).join('+'));
  // An i with its dot, an o with its counter, and a symbol with an eye drawn on top.
  assert.deepEqual(starts(`<path d="${box(200, 40, 10, 50)}${box(200, 25, 10, 10)}${box(240, 40, 40, 50)}${box(250, 50, 20, 30)}"/><path fill="#30ba78" d="${box(0, 0, 120, 90)}"/><path fill="#fff" d="${box(80, 20, 10, 10)}"/>`),
    ['symbol M0 0+M80 20', 'M200 40', 'M240 40']);
  // Two lines under a symbol, all in one path, listed out of order in the file.
  assert.deepEqual(starts(`<path d="${box(60, 80, 20, 8)}${box(100, 60, 20, 12)}${box(60, 60, 20, 12)}${box(100, 80, 20, 8)}${box(50, 0, 80, 54)}"/>`),
    ['symbol M50 0', 'M60 60', 'M100 60', 'M60 80', 'M100 80']);
  // Inherited paint, class and style rules, and the plain shapes.
  const plain = kit.piecesOf(svg('<style>.a{fill:#ff0000}</style><g fill="#00f"><rect x="0" y="0" width="10" height="20"/><circle class="a" cx="40" cy="10" r="10"/></g><polygon style="fill:lime" points="80,0 100,0 90,20"/>'));
  assert.deepEqual(plain!.pieces.map((p) => p.paths[0]!.fill), ['#00f', '#ff0000', 'lime']);
});

test('a logo that cannot be cut apart moves whole, and says so', async () => {
  const two = '<path d="M0 0h50v50H0z"/><path d="M90 0h50v50H90z"/>';
  assert.equal(kit.piecesOf(svg(two))!.pieces.length, 2);
  const refused: Record<string, string> = {
    'one shape': '<path d="M0 0h50v50H0z"/>',
    'overlapping shapes': '<path d="M0 0h50v50H0z"/><path fill="#fff" d="M40 0h50v50H40z"/>',
    'a gradient': `<defs><linearGradient id="g"><stop/></linearGradient></defs>${two}`,
    'a gradient fill': two.replace('<path', '<path fill="url(#g)"'),
    'a stroke': two.replace('<path', '<path stroke="#000"'),
    'a transform': `<g transform="translate(5)">${two}</g>`,
    'a mask': two.replace('<path', '<path mask="url(#m)"'),
    'live text': `${two}<text>Name</text>`,
    'a script': `${two}<script>alert(1)</script>`,
    'a colour that is not one': two.replace('<path', '<path fill="red;x:url(//example.org)"'),
    'broken path data': two.replace('h50v50', 'h50 v'),
    'too many letters': Array.from({ length: 40 }, (_, i) => `<path d="M${i * 10} 0h5v5h-5z"/>`).join(''),
  };
  for (const [label, body] of Object.entries(refused)) assert.equal(kit.piecesOf(svg(body)), null, label);

  const runtime = await createRuntime(tool, themed(), { arrive: 'pop' });
  assert.match(runtime.getHydrated(), /<div class="lg-mark-in" data-m="logos0">/);
  assert.match(runtime.getNotices().arrive?.text ?? '', /moves whole/);
  await runtime.setInput('arrive', 'fade');
  assert.equal(runtime.getNotices().arrive, undefined, 'the others move every logo whole');
  runtime.destroy();
});

test('a partner gets the weight of the logo it stands beside', async () => {
  const html = await hydrate({ piece: 'partner', arrangement: 'split', partners: [{ logo: null, name: 'Harbour Trust' }] });
  const sizes = boxes(html).map((b) => b.w * b.h);
  assert.equal(sizes.length, 2);
  assert.ok(Math.abs(sizes[0]! / sizes[1]! - 1) < 0.02, sizes.join(' and '));
  assert.match(html, /<span class="lg-name"[^>]*>Harbour Trust<\/span>/, 'a partner with no file is written out');
});

test('a joiner lines up with the logos on both sides', async () => {
  for (const arrangement of ['centre', 'corner']) for (const heading of ['', 'Better together']) {
    const html = await hydrate({ piece: 'partner', arrangement, heading, partners: [{ logo: null, name: 'Northfield' }] });
    const group = /class="lg-group" style="[^"]*height:([\d.]+)%[^"]*flex-direction:row/.exec(html);
    assert.ok(group, `${arrangement} is a row`);
    // The joiner fills the group's height and is centred there, so the group is as tall as its tallest logo.
    const tallest = Math.max(...[...html.matchAll(/class="lg-mark" style="width:[\d.]+%;height:([\d.]+)%"/g)].map((m) => Number(m[1])));
    assert.ok(Math.abs(tallest - 100) < 0.01, `${arrangement}: ${tallest}`);
  }
});

test('a design system\'s smallest size and clear space are kept', async () => {
  const small = await hydrate({ piece: 'partner', arrangement: 'centre', partners: Array.from({ length: 6 }, (_, i) => ({ logo: null, name: `Partner ${i}` })) });
  const wide = await hydrate({ piece: 'partner', arrangement: 'centre', partners: Array.from({ length: 6 }, (_, i) => ({ logo: null, name: `Partner ${i}` })) }, { clearSpace: { value: 1, unit: 'mark-height' } });
  const gap = (h: string): number => { const cell = /class="lg-group" style="[^"]*?width:([\d.]+)%/.exec(h)!, joint = /class="lg-joint" style="height:100%;width:([\d.]+)%/.exec(h)!; return Number(cell[1]) * Number(joint[1]) * 1920 / 1e4 / boxes(h)[0]!.h; };
  assert.ok(gap(wide) >= 1.99, `one logo height on each side, ${gap(wide)}`);
  assert.ok(gap(wide) > gap(small));
});

/** A symbol and twelve letters. */
const LETTERS = (w: number, h: number): string => `data:image/svg+xml;base64,${Buffer.from(svg(`<path fill="#04372f" d="M0 0h${w * 0.25}v${h}H0z"/><path d="${Array.from({ length: 12 }, (_, i) => `M${w * (0.3 + i * 0.058)} ${h * 0.3}h${w * 0.04}v${h * 0.5}h${-w * 0.04}z`).join('')}"/>`, `0 0 ${w} ${h}`)).toString('base64')}`;

interface Motion { steps: Record<string, string>; end: number; holdMs: number; outMs: number; clip: number }
const motionOf = (html: string): Motion => JSON.parse(/class="lg-motion-data">([\s\S]*?)<\/script>/.exec(html)![1]!) as Motion;

test('motion is left out until it is asked for, ends on the finished frame and fits the clip', async () => {
  assert.doesNotMatch(await hydrate({}), /class="lg-clock"|type="application\/json"|data-clip-ms/);
  const css = await read('logo-motion/styles.css');
  const grammar = /^([a-z][a-z0-9-]*) (\d+)ms (?:linear|cubic-bezier\([\d.,-]+\)) (\d+)ms$/;
  for (const piece of ['logo', 'endcard', 'partner', 'icon']) for (const arrive of ['fade', 'rise', 'uncover', 'pass', 'build', 'pop']) for (const arrangement of ['fields', 'centre', 'corner', 'split']) for (const leave of [false, true]) {
    const html = await hydrate({ piece, arrive, arrangement, leave, hold: 2, heading: 'Made to be mended </script>', link: 'yourname.org', partners: [{ logo: null, name: 'Northfield' }] }, undefined, LETTERS);
    const m = motionOf(html), label = `${piece} ${arrive} ${arrangement}`;
    assert.equal(Object.keys(m.steps).filter((k) => /^logos0p\d+$/.test(k)).length, arrive === 'build' || arrive === 'pop' ? 13 : 0, label);
    for (const [part, step] of Object.entries(m.steps)) {
      const read = grammar.exec(step);
      assert.ok(read, `${label}: ${part} is ${step}`);
      assert.ok(css.includes(`@keyframes ${read[1]} `), `${label}: ${read[1]} is drawn`);
      assert.ok(Number(read[2]) + Number(read[3]) <= m.end + 1, `${label}: ${part} is still moving at the hold`);
      assert.ok(html.includes(`data-m="${part}"`), `${label}: ${part} is on the page`);
    }
    assert.ok(Math.abs(m.clip - (m.end + 2000 + m.outMs)) <= 1, label);
    assert.equal(m.outMs > 0, leave, label);
    assert.ok(html.includes(`data-clip-ms="${m.clip}"`), label);
    assert.ok(m.end < 6000, `${label}: ${m.end} ms before the frame is finished`);
  }
});

test('unknown choices fall back, and a design system with no logo says what to do', async () => {
  const plain = await hydrate({});
  assert.equal(await hydrate({ arrangement: 'constructor', ground: '__proto__', arrive: 'toString' }), plain);
  const runtime = await createRuntime(tool, baseHost(), {});
  assert.match(runtime.getHydrated(), /Add a logo to this design system/);
  runtime.destroy();
});

test('the hook can run in a Worker, and every starting piece uses real inputs', async () => {
  const { clean, realmBound } = analyseIsolation(source);
  assert.ok(clean, `reaches for ${realmBound.join(', ')}`);
  assert.equal(tool.manifest.isolate, true);
  const inputs = new Map(tool.manifest.inputs.map((i) => [i.id, i]));
  const files = (await readdir(new URL('logo-motion/templates/', root))).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 8);
  for (const f of files) {
    const t = JSON.parse(await read(`logo-motion/templates/${f}`)) as { values: Record<string, unknown> };
    for (const [k, v] of Object.entries(t.values)) {
      assert.ok(inputs.has(k) || k.startsWith('__export_'), `${f}: ${k}`);
      const options = inputs.get(k)?.options as { value: string }[] | undefined;
      if (options) assert.ok(options.some((o) => o.value === v), `${f}: ${k} is ${String(v)}`);
    }
  }
});
