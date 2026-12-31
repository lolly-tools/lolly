// SPDX-License-Identifier: MPL-2.0
/**
 * Logo in Motion (community/logo-motion): where the logo goes, which version it is, and
 * that nothing ever changes the artwork.
 *
 * The hook works the frame out as plain rectangles, so it can be checked without a browser.
 * How the words fit their place needs a real browser and is not covered here.
 *
 * Run with: node --test tests/logo-motion.test.ts
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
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
interface Sizes { side: number; heights: number[]; widths: number[]; gap: number }
const kit = new Function('host', `${source}\n;return { frame, palette, contrast, inkOn, groupSizes, washStrength };`)(undefined) as {
  frame(piece: string, arrangement: string, w: number, h: number, p: Palette, has: Has): Frame;
  palette(ground: string, t: Theme): Palette;
  contrast(a: string, b: string): number;
  inkOn(ground: string, t: Theme): string;
  groupSizes(items: { aspect: number }[], cell: { w: number; h: number }, stacked: boolean, clear: number, minPx: number): Sizes;
  washStrength(ground: string, ink: string): number;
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
const themed = (marks?: object): ReturnType<typeof baseHost> => {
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
    tokens: { ...host.tokens, resolve: async (ref: string) => set.resolve(ref), snapshot: async () => ({ document }) },
    assets: { ...host.assets, get: async (id: string) => (id.startsWith('logo/') ? { id, type: 'vector', format: 'svg', url: `${SVG(id.includes('vertical') ? 100 : 400, 100)}#${id.slice(5)}` } : null), bytes: async (url: string) => new Uint8Array(Buffer.from(url.split(',')[1]!.split('#')[0]!, 'base64')) },
  } as unknown as ReturnType<typeof baseHost>;
};

async function hydrate(values: Record<string, unknown>, marks?: object): Promise<string> {
  const runtime = await createRuntime(tool, themed(marks), values as Record<string, InputValue>);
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

test('the artwork is only ever placed whole, moving or still', async () => {
  const css = await read('logo-motion/styles.css');
  for (const arrive of ['none', 'fade', 'rise', 'uncover', 'pass']) for (const arrangement of ['fields', 'centre', 'corner', 'split']) {
    const html = await hydrate({ arrive, arrangement, ground: 'tint' });
    const [box] = boxes(html);
    assert.ok(box, `${arrive} ${arrangement}`);
    const aspect = box.w / box.h;
    assert.ok(Math.abs(aspect - (used(html).startsWith('vertical') ? 1 : 4)) < 0.02, `${arrive} ${arrangement}: ${aspect}`);
  }
  // No recolouring, turning, skewing or one-sided stretch anywhere in the tool.
  assert.doesNotMatch(css, /filter:|mix-blend|rotate\(|skew|scale[XY]\(|scale\([^)]*,/);
});

test('a partner gets the weight of the logo it stands beside', async () => {
  const html = await hydrate({ piece: 'partner', arrangement: 'split', partners: [{ logo: null, name: 'Harbour Trust' }] });
  const sizes = boxes(html).map((b) => b.w * b.h);
  assert.equal(sizes.length, 2);
  assert.ok(Math.abs(sizes[0]! / sizes[1]! - 1) < 0.02, sizes.join(' and '));
  assert.match(html, /<span class="lg-name"[^>]*>Harbour Trust<\/span>/, 'a partner with no file is written out');
});

test('a design system\'s smallest size and clear space are kept', async () => {
  const small = await hydrate({ piece: 'partner', arrangement: 'centre', partners: Array.from({ length: 6 }, (_, i) => ({ logo: null, name: `Partner ${i}` })) });
  const wide = await hydrate({ piece: 'partner', arrangement: 'centre', partners: Array.from({ length: 6 }, (_, i) => ({ logo: null, name: `Partner ${i}` })) }, { clearSpace: { value: 1, unit: 'mark-height' } });
  const gap = (h: string): number => { const cell = /class="lg-group" style="[^"]*?width:([\d.]+)%/.exec(h)!, joint = /class="lg-joint" style="height:100%;width:([\d.]+)%/.exec(h)!; return Number(cell[1]) * Number(joint[1]) * 1920 / 1e4 / boxes(h)[0]!.h; };
  assert.ok(gap(wide) >= 1.99, `one logo height on each side, ${gap(wide)}`);
  assert.ok(gap(wide) > gap(small));
});

interface Motion { steps: Record<string, string>; end: number; holdMs: number; outMs: number; clip: number }
const motionOf = (html: string): Motion => JSON.parse(/class="lg-motion-data">([\s\S]*?)<\/script>/.exec(html)![1]!) as Motion;

test('motion is left out until it is asked for, ends on the finished frame and fits the clip', async () => {
  assert.doesNotMatch(await hydrate({}), /class="lg-clock"|type="application\/json"|data-clip-ms/);
  const css = await read('logo-motion/styles.css');
  const grammar = /^([a-z][a-z0-9-]*) (\d+)ms (?:linear|cubic-bezier\([\d.,-]+\)) (\d+)ms$/;
  for (const piece of ['logo', 'endcard', 'partner', 'icon']) for (const arrive of ['fade', 'rise', 'uncover', 'pass']) for (const arrangement of ['fields', 'centre', 'corner', 'split']) for (const leave of [false, true]) {
    const html = await hydrate({ piece, arrive, arrangement, leave, hold: 2, heading: 'Made to be mended </script>', link: 'yourname.org', partners: [{ logo: null, name: 'Northfield' }] });
    const m = motionOf(html), label = `${piece} ${arrive} ${arrangement}`;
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
