// SPDX-License-Identifier: MPL-2.0
/**
 * Logo Wall (community/logo-wall) - the <svg> wall, its tiers and its manners on a
 * host with no canvas.
 *
 * Loads the REAL tool from disk and drives it through the engine with the shared
 * base host, which has no host.raster: exactly the lean CLI or a hosted MCP server.
 * What is pinned here:
 *  - the template's root drawable is an <svg> at the canvas size (1280 x 720), which
 *    is what lets the CLI, the TUI and the MCP server export it with no browser;
 *  - an untiered wall places every logo where the pre-1.5.0 CSS grid did: equal
 *    columns and rows inside the padding, the logo box size% of its cell, centred;
 *  - step & repeat offsets brick rows by half a cell with every row's logos the
 *    same size, and clips at the padding edge;
 *  - tiers group logos in first-appearance order, each under its heading, with
 *    Step down sizing fitting one more logo across each lower tier;
 *  - a canvas of another shape (engine 1.293's ctx.canvasSize, 1080 x 1920 or an
 *    A4 page) lays the wall out in a frame of that shape at mount and again when
 *    the size changes, so the live preview is the wall the export writes;
 *  - an export at a shape other than the canvas's lays the wall out again in a
 *    frame of that shape and puts the canvas back afterwards, while an export at
 *    the canvas's own shape is the canvas as drawn;
 *  - with no canvas the wall still renders and says which steps it skipped;
 *  - text-typed block values ("false", "") read as the words they are, so a
 *    compact share link or a CSV import does not vectorise or hide a logo.
 *
 * Run with: node --test tests/logo-wall.test.ts
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { JSDOM } from 'jsdom';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import type { InputValue } from '../engine/src/inputs.ts';
import { matchesShowIf } from '../engine/src/inputs.ts';
import { buildLogoWallLockup } from '../scripts/build-logo-wall-lockup.ts';
import { createNodeTextAPI } from '../packages/node-shell/src/text.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');
const PACK_MOUNTED = existsSync(COMMUNITY);
const SKIP = !PACK_MOUNTED && 'community pack not mounted';
if (PACK_MOUNTED) {
  assert.ok(existsSync(join(COMMUNITY, 'logo-wall', 'tool.json')),
    'community/logo-wall/tool.json is missing - pack is mounted, so the tool was renamed or deleted');
}
const tool: any = SKIP ? null : await loadTool('logo-wall', fetchFile);

/** A tiny SVG logo as a baked ref, the shape a web upload or the CLI produces. */
function svgLogo(name: string, w = 200, h = 100): Record<string, unknown> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#e2231a"/></svg>`;
  return { source: 'user', id: name, type: 'vector', format: 'svg', url: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'), meta: { baked: true, name } };
}
/** A raster logo ref (the bytes are never decoded here: the host has no canvas). */
function pngLogo(name: string): Record<string, unknown> {
  return { source: 'user', id: name, type: 'raster', format: 'png', url: 'data:image/png;base64,iVBORw0KGgo=', meta: { baked: true, name } };
}

interface Box { x: number; y: number; w: number; h: number; index: number; label: string }

/** Every <image> the wall drew, in document order. */
function images(html: string): Box[] {
  return [...html.matchAll(/<image\b([^>]*)>/g)].map((m) => {
    const attr = (n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(m[1]!)?.[1] ?? '';
    return {
      x: Number(attr('x')), y: Number(attr('y')), w: Number(attr('width')), h: Number(attr('height')),
      index: Number(/logos:(\d+)/.exec(attr('data-canvas-input'))?.[1] ?? -1), label: attr('aria-label'),
    };
  });
}

/** The tier headings, in document order. */
function headings(html: string): string[] {
  return [...html.matchAll(/<text class="lw-heading"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]!);
}

async function mount(values: Record<string, unknown>, logs: string[] = []) {
  const rt = await createRuntime(tool, baseHost({ log: (_level: string, msg: string) => { logs.push(msg); } }), values as Record<string, InputValue>);
  return rt.getHydrated() as string;
}

const near = (a: number, b: number, msg: string) => assert.ok(Math.abs(a - b) < 0.02, `${msg}: ${a} vs ${b}`);

test('default wall matches the captured SVG byte for byte', { skip: SKIP }, async () => {
  const source = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect width="200" height="100" fill="black"/></svg>';
  const logos = ['your-logo', 'partner-name'].map(name => ({ logo: {
    source: 'user', id: name, type: 'vector', format: 'svg',
    url: 'data:image/svg+xml;base64,' + Buffer.from(source).toString('base64'), meta: { baked: true, name },
  } }));
  const expected = await readFile(new URL('./fixtures/logo-wall/default-wall.svg', import.meta.url), 'utf8');
  assert.equal(await mount({ logos }), expected);
});

test('the shipped lockup solver matches the engine source', { skip: SKIP }, async () => {
  assert.equal(await fetchFile('logo-wall/hooks.js'), await buildLogoWallLockup());
});

const pairLogos = [
  { logo: svgLogo('Lolly Demo', 225, 100) },
  { logo: svgLogo('Partner', 200, 100) },
];

function lockupParts(html: string) {
  const dom = new JSDOM(html);
  const rules = [...dom.window.document.querySelectorAll('.lw-rule')].map(el => ({
    x: Number(el.getAttribute('x')), y: Number(el.getAttribute('y')),
    w: Number(el.getAttribute('width')), h: Number(el.getAttribute('height')), fill: el.getAttribute('fill'),
  }));
  const text = dom.window.document.querySelector('.lw-caption');
  const caption = text ? {
    x: Number(text.getAttribute('x')), y: Number(text.getAttribute('y')),
    size: Number(text.getAttribute('font-size')), text: text.textContent, fill: text.getAttribute('fill'),
    font: text.getAttribute('font-family'),
  } : null;
  dom.window.close();
  return { marks: images(html), rules, caption };
}

for (const [width, height, direction] of [[1200, 628, 'row'], [1080, 1080, 'either'], [1080, 1920, 'stack']] as const) {
  test(`pair fits ${width} by ${height} with a clear rule and caption`, { skip: SKIP }, async () => {
    const values = { logos: pairLogos, arrangement: 'pair', caption: 'In partnership', trim: false };
    const live = await exportAt(values, { width, height }, { width, height });
    const restaged = await exportAt(values, { width, height });
    const { marks, rules, caption } = lockupParts(live.written);
    assert.deepEqual(lockupParts(restaged.written), lockupParts(live.written));
    assert.equal(live.before, live.after);
    assert.equal(restaged.before, restaged.after);
    assert.ok(restaged.kept);
    assert.equal(marks.length, 2);
    assert.equal(rules.length, 1);
    assert.ok(caption);
    const [a, b] = marks as [Box, Box];
    const rule = rules[0]!;
    near(a.h, b.h, 'parity');
    near(a.w / a.h, 2.25, 'first mark proportion');
    near(b.w / b.h, 2, 'second mark proportion');
    const row = rule.h > rule.w;
    if (direction !== 'either') assert.equal(row, direction === 'row');
    for (const mark of marks) {
      assert.ok(mark.x >= 48 - 0.02);
      assert.ok(mark.x + mark.w <= width - 48 + 0.02);
      assert.ok(mark.y >= 48 && mark.y + mark.h <= height - 48);
    }
    if (row) {
      near(rule.h, a.h, 'row rule length');
      near(rule.x - a.x - a.w, a.h / 2, 'first clear space');
      near(b.x - rule.x - rule.w, b.h / 2, 'second clear space');
      near(rule.w, Math.max(1, a.h / 160), 'rule thickness');
    } else {
      near(rule.w, Math.max(a.w, b.w) * 0.4, 'stack rule length');
      near(rule.y - a.y - a.h, a.h / 2, 'first clear space');
      near(b.y - rule.y - rule.h, b.h / 2, 'second clear space');
      near(rule.h, Math.max(1, a.h / 160), 'rule thickness');
    }
    near(caption.size, Math.max(12, a.h * 0.22), 'caption size');
    near(caption.x, width / 2, 'caption centred');
    near(caption.y - caption.size - Math.max(a.y + a.h, b.y + b.h), a.h / 2, 'caption gap');
    near((Math.min(a.y, b.y) + caption.y + caption.size * 0.2) / 2, height / 2, 'lockup and caption line box centred');
    const drawnWidth = Math.max(...marks.map(m => m.x + m.w)) - Math.min(...marks.map(m => m.x));
    const drawnHeight = caption.y + caption.size * 0.2 - Math.min(...marks.map(m => m.y));
    assert.ok(Math.abs(drawnWidth - (width - 96)) < 0.02 || Math.abs(drawnHeight - (height - 96)) < 0.02, 'fills the limiting dimension inside padding');
    assert.equal(caption.fill, rule.fill);
  });
}

for (const [arrangement, count, width, height] of [
  ['pair', 2, 1200, 628], ['pair', 2, 1080, 1080], ['pair', 2, 1080, 1920], ['strip', 6, 1920, 400],
] as const) {
  test(`${arrangement} marks, rules and caption line box stay inside padding at ${width} by ${height}`, { skip: SKIP }, async () => {
    const logos = Array.from({ length: count }, (_, index) => pairLogos[index % 2]!);
    const { written } = await exportAt({ logos, arrangement, divider: 'rule', caption: 'In partnership', trim: false }, { width, height });
    const { marks, rules, caption } = lockupParts(written);
    assert.equal(marks.length, count);
    assert.ok(rules.length);
    assert.ok(caption);
    const text = createNodeTextAPI({ repoRoot: dirname(COMMUNITY) });
    const family = caption.font!.split(',')[0]!.replace(/^'|'$/g, '');
    const font = await text.fontUrl!(family);
    assert.ok(font, 'the caption face resolves to a real font');
    const shaped = await text.toPath({ text: caption.text!, fontUrl: font.url, fontSize: caption.size, variations: font.variations });
    const line = { x: caption.x - shaped.advanceWidth / 2, y: caption.y - caption.size, w: shaped.advanceWidth, h: caption.size * 1.2 };
    const inside = (box: Pick<Box, 'x' | 'y' | 'w' | 'h'>, label: string) => {
      assert.ok(box.x >= 48 - 0.02 && box.x + box.w <= width - 48 + 0.02, `${label}: horizontal padding`);
      assert.ok(box.y >= 48 - 0.02 && box.y + box.h <= height - 48 + 0.02, `${label}: vertical padding (${box.y} + ${box.h})`);
    };
    for (const [index, mark] of marks.entries()) inside(mark, `mark ${index}`);
    for (const [index, rule] of rules.entries()) inside(rule, `rule ${index}`);
    inside(line, 'caption line box');
    assert.ok(shaped.bbox);
    inside({ x: line.x + shaped.bbox.x1, y: caption.y + shaped.bbox.y1,
      w: shaped.bbox.x2 - shaped.bbox.x1, h: shaped.bbox.y2 - shaped.bbox.y1 }, 'caption glyphs');
    const bottom = Math.max(...[...marks, ...rules].map(box => box.y + box.h));
    near(line.y - bottom, Math.max(...marks.map(mark => mark.h)) / 2, 'gap above the whole line box');
    near((Math.min(...[...marks, ...rules].map(box => box.y)) + line.y + line.h) / 2, height / 2, 'whole group centred');
  });
}

test('presence alone sets pair heights; strip ignores presence, and its rule keeps a quarter of the height clear', { skip: SKIP }, async () => {
  const logos = pairLogos.map((row, i) => ({ ...row, presence: i ? 'small' : 'hero', scale: i ? 300 : 25, tier: 'Guest' }));
  const pair = lockupParts(await mount({ logos, arrangement: 'pair', trim: false }));
  near(pair.marks[0]!.h / pair.marks[1]!.h, 1.6 / 0.72, 'presence ratio');
  const strip = await exportAt({ logos: [...logos, ...logos, ...logos], arrangement: 'strip', gap: 32, trim: false, repeat: 'brick' }, { width: 600, height: 400 });
  const { marks, rules } = lockupParts(strip.written);
  assert.equal(marks.length, 6);
  assert.deepEqual(marks.map(m => m.index), [0, 1, 2, 3, 4, 5]);
  const rows = new Set(marks.map(m => m.y));
  assert.ok(rows.size > 1);
  assert.equal(rules.length, marks.length - rows.size);
  for (const mark of marks) {
    near(mark.h, marks[0]!.h, 'strip height');
    assert.ok(mark.x >= 48 - 0.02 && mark.x + mark.w <= 552 + 0.02);
    assert.ok(mark.y >= 48 - 0.02 && mark.y + mark.h <= 352 + 0.02);
  }
  for (const rule of rules) {
    // Each side of a rule keeps the larger of half the Gap input and a quarter of the mark's height.
    const clearance = Math.max((32 - rule.w) / 2, marks[0]!.h / 4);
    const left = marks.find(m => Math.abs(m.y - rule.y) < 0.02 && Math.abs(rule.x - m.x - m.w - clearance) < 0.02);
    const right = marks.find(m => Math.abs(m.y - rule.y) < 0.02 && Math.abs(m.x - rule.x - rule.w - clearance) < 0.02);
    assert.ok(left && right, 'rule sits between neighbours on its line');
    near(right.x - left.x - left.w, 2 * clearance + rule.w, 'space between marks');
    near(rule.h, left.h, 'strip rule height');
    near(rule.w, Math.max(1, left.h / 160), 'strip rule thickness');
  }
  // With no rule, the Gap input alone spaces a strip, as in the wall.
  const plain = lockupParts((await exportAt({ logos: [...logos, ...logos, ...logos], arrangement: 'strip', divider: 'none', gap: 32, trim: false }, { width: 600, height: 400 })).written);
  assert.equal(plain.rules.length, 0);
  const line = plain.marks.filter(m => Math.abs(m.y - plain.marks[0]!.y) < 0.02).sort((a, b) => a.x - b.x);
  assert.ok(line.length > 1);
  near(line[1]!.x - line[0]!.x - line[0]!.w, 32, 'gap between marks with no rule');
});

for (const [count, width, expectedRows] of [[6, 1920, [3, 3]], [6, 600, [2, 2, 2]], [7, 1920, [4, 3]]] as const) {
  test(`strip draws ${count} marks at ${width} by 400 in balanced centred rows`, { skip: SKIP }, async () => {
    const logos = Array.from({ length: count }, (_, index) => pairLogos[index % 2]!);
    const { written } = await exportAt({ logos, arrangement: 'strip', gap: 32, gapY: 40, trim: false }, { width, height: 400 });
    const { marks, rules } = lockupParts(written);
    const rows = [...new Set(marks.map(mark => mark.y))].map(y => marks.filter(mark => mark.y === y));
    assert.deepEqual(rows.map(row => row.length), expectedRows);
    assert.deepEqual(marks.map(mark => mark.index), Array.from({ length: count }, (_, i) => i));
    assert.equal(rules.length, count - rows.length);
    for (const [index, row] of rows.entries()) {
      near((row[0]!.x + row.at(-1)!.x + row.at(-1)!.w) / 2, width / 2, 'row centred');
      if (index) near(row[0]!.y - rows[index - 1]![0]!.y - row[0]!.h, 40, 'vertical input gap');
      for (const mark of row) near(mark.h, marks[0]!.h, 'common height');
    }
    const candidates = Array.from({ length: count }, (_, i) => {
      const lines = i + 1;
      let start = 0;
      const widths = Array.from({ length: lines }, (_, line) => {
        const length = Math.floor(count / lines) + (line < count % lines ? 1 : 0);
        const proportions = Array.from({ length }, (_, j) => (start + j) % 2 ? 2 : 2.25);
        start += length;
        return (width - 96 - (length - 1) * 32) / proportions.reduce((sum, p) => sum + p, 0);
      });
      return Math.min(...widths, (304 - (lines - 1) * 40) / lines);
    });
    near(marks[0]!.h, Math.max(...candidates), 'largest feasible height');
  });
}

test('pair without a divider or caption uses the padding box', { skip: SKIP }, async () => {
  for (const [width, height] of [[1080, 1080], [1080, 1920]] as const) {
    const { written } = await exportAt({ logos: pairLogos, arrangement: 'pair', divider: 'none', trim: false }, { width, height });
    const { marks, rules, caption } = lockupParts(written);
    assert.deepEqual(rules, []);
    assert.equal(caption, null);
    const [a, b] = marks as [Box, Box];
    near(b.y - a.y - a.h, a.h / 2, 'clear space between marks');
    const drawnWidth = Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x);
    const drawnHeight = b.y + b.h - a.y;
    assert.ok(Math.abs(drawnWidth - (width - 96)) < 0.02 || Math.abs(drawnHeight - (height - 96)) < 0.02);
  }
});

test('empty captions keep no band; none removes the rule; captions use escaped brand text', { skip: SKIP }, async () => {
  const host = baseHost({ tokens: { resolve: async (ref: string) => ref === '{font.brand}' ? 'Harbour Sans' : ref === '{font.display}' ? 'Harbour Display' : null } });
  const rt = await createRuntime(tool, host, { logos: pairLogos, arrangement: 'pair', trim: false, caption: '<Guest & "Partner">' } as Record<string, InputValue>);
  const html = rt.getHydrated() as string;
  assert.match(html, /&lt;Guest &amp; &quot;Partner&quot;&gt;/);
  assert.match(lockupParts(html).caption!.font!, /^'Harbour Sans', /);
  assert.doesNotMatch(lockupParts(html).caption!.font!, /Harbour Display/);
  const css = await fetchFile('logo-wall/styles.css');
  assert.match(css, /\.lw-svg text\.lw-caption\s*\{\s*font-family: var\(--font-brand,/);
  await rt.setInput('caption', '');
  await rt.setInput('divider', 'none');
  const plain = lockupParts(rt.getHydrated() as string);
  assert.equal(plain.caption, null);
  assert.deepEqual(plain.rules, []);
  const top = Math.min(...plain.marks.map(m => m.y));
  const bottom = Math.max(...plain.marks.map(m => m.y + m.h));
  near((top + bottom) / 2, 360, 'no caption band');
  rt.destroy();
});

test('pair resizing changes orientation and wall-only inputs do not affect the result', { skip: SKIP }, async () => {
  const rt = await createRuntime(tool, baseHost(), { logos: pairLogos, arrangement: 'pair', trim: false } as Record<string, InputValue>, { canvasSize: { width: 1200, height: 628 } });
  const wide = rt.getHydrated() as string;
  await rt.setInput('columns', 1);
  await rt.setInput('gapY', 160);
  await rt.setInput('tierSizing', 'even');
  await rt.setInput('repeat', 'brick');
  assert.equal(rt.getHydrated(), wide);
  await rt.setCanvasSize({ width: 1080, height: 1920 });
  const tall = lockupParts(rt.getHydrated() as string);
  assert.ok(tall.rules[0]!.w > tall.rules[0]!.h);
  await rt.setCanvasSize({ width: 1200, height: 628 });
  assert.equal(rt.getHydrated(), wide);
  rt.destroy();
});

test('pair joiner draws cross or none, and default rule stays byte-identical', { skip: SKIP }, async () => {
  const defaultRule = (await exportAt({ logos: pairLogos, arrangement: 'pair', trim: false }, { width: 1200, height: 628 })).written;
  const explicitRule = (await exportAt({ logos: pairLogos, arrangement: 'pair', joiner: 'rule', trim: false }, { width: 1200, height: 628 })).written;
  assert.equal(explicitRule, defaultRule);

  for (const [width, height] of [[1200, 628], [1080, 1920]] as const) {
    const { written } = await exportAt({ logos: pairLogos, arrangement: 'pair', joiner: 'cross', trim: false }, { width, height });
    assert.match(written, /class="lw-cross"/);
    assert.doesNotMatch(written, /class="lw-rule"/);
    const lines = [...written.matchAll(/<line\b[^>]*>/g)];
    assert.equal(lines.length, 2);
  }

  const noneSvg = (await exportAt({ logos: pairLogos, arrangement: 'pair', joiner: 'none', trim: false }, { width: 1200, height: 628 })).written;
  assert.doesNotMatch(noneSvg, /class="lw-(?:rule|cross)"/);
});

test('pair plate draws behind a mark whose relation grounds exclude the background', { skip: SKIP }, async () => {
  const councilLogo = {
    ...svgLogo('Harbour Shire Council', 200, 100),
    id: 'harbour/council/colour',
  };
  const relationDoc = {
    $extensions: {
      'com.suse.lolly': {
        relations: [{
          id: 'shire-council',
          label: 'Harbour Shire Council',
          role: 'parent',
          marks: [{ asset: 'harbour/council/colour', grounds: ['#ffffff', '#000000'] }],
        }],
      },
    },
  };
  const host = baseHost({
    tokens: {
      resolve: async () => null,
      snapshot: async () => ({ document: relationDoc, system: null, version: null, selection: {} }),
    },
  });
  const logos = [{ logo: svgLogo('Lolly Demo', 200, 100) }, { logo: councilLogo }];

  // Sand ground is outside ['#ffffff', '#000000']: plate draws in #ffffff behind logos.
  const rtSand = await createRuntime(tool, host, {
    logos,
    arrangement: 'pair',
    joiner: 'cross',
    plate: 'auto',
    ground: 'surface',
    background: '#e6d9c2',
    transparentBg: false,
    trim: false,
  } as Record<string, InputValue>, { canvasSize: { width: 1200, height: 628 } });
  const sandHtml = rtSand.getHydrated() as string;
  assert.match(sandHtml, /<g class="lw-plates"><rect class="lw-plate"[^>]*fill="#ffffff"/);
  assert.ok(sandHtml.indexOf('class="lw-plates"') < sandHtml.indexOf('class="lw-logo"'), 'plate paints behind marks');
  rtSand.destroy();

  // White ground is inside ['#ffffff', '#000000']: no plate needed.
  const rtWhite = await createRuntime(tool, host, {
    logos,
    arrangement: 'pair',
    plate: 'auto',
    ground: 'surface',
    background: '#ffffff',
    transparentBg: false,
    trim: false,
  } as Record<string, InputValue>, { canvasSize: { width: 1200, height: 628 } });
  assert.doesNotMatch(rtWhite.getHydrated() as string, /class="lw-plate"/);
  rtWhite.destroy();

  // Explicit off suppresses the plate even on sand.
  const rtOff = await createRuntime(tool, host, {
    logos,
    arrangement: 'pair',
    plate: 'off',
    ground: 'surface',
    background: '#e6d9c2',
    transparentBg: false,
    trim: false,
  } as Record<string, InputValue>, { canvasSize: { width: 1200, height: 628 } });
  assert.doesNotMatch(rtOff.getHydrated() as string, /class="lw-plate"/);
  rtOff.destroy();
});

test('a third logo gives the specified notice and switching away clears it', { skip: SKIP }, async () => {
  const rt = await createRuntime(tool, baseHost(), { logos: [...pairLogos, { logo: svgLogo('Third') }], arrangement: 'pair', trim: false } as Record<string, InputValue>);
  assert.deepEqual(images(rt.getHydrated() as string).map(m => m.label), ['Lolly Demo', 'Partner']);
  assert.deepEqual(rt.getNotices().arrangement, { tone: 'info', text: 'A pair draws the first two logos.' });
  await rt.setCanvasSize({ width: 110, height: 110 });
  assert.equal(rt.getNotices().arrangement?.tone, 'warning');
  await rt.setCanvasSize({ width: 1200, height: 628 });
  assert.deepEqual(rt.getNotices().arrangement, { tone: 'info', text: 'A pair draws the first two logos.' });
  await rt.setInput('arrangement', 'wall');
  assert.equal(rt.getNotices().arrangement, undefined);
  assert.equal(images(rt.getHydrated() as string).length, 3);
  const model = rt.getModel();
  for (const id of ['columns', 'tierHeadings', 'tierSizing', 'headingColor', 'repeat', 'repeatRows']) {
    const input = model.find(i => i.id === id)!;
    assert.equal(matchesShowIf(input.showIf, { arrangement: 'wall', repeat: 'grid' }), true, id);
    for (const arrangement of ['pair', 'strip']) assert.equal(matchesShowIf(input.showIf, { arrangement, repeat: 'grid' }), false, id);
  }
  const gapY = model.find(i => i.id === 'gapY')!;
  assert.equal(matchesShowIf(gapY.showIf, { arrangement: 'pair' }), false);
  for (const arrangement of ['wall', 'strip']) assert.equal(matchesShowIf(gapY.showIf, { arrangement }), true);
  const dividerInput = model.find(i => i.id === 'divider')!;
  assert.equal(matchesShowIf(dividerInput.showIf, { arrangement: 'strip' }), true);
  assert.equal(matchesShowIf(dividerInput.showIf, { arrangement: 'pair' }), false);
  assert.equal(matchesShowIf(dividerInput.showIf, { arrangement: 'wall' }), false);
  for (const id of ['joiner', 'plate']) {
    const input = model.find(i => i.id === id)!;
    assert.equal(matchesShowIf(input.showIf, { arrangement: 'pair' }), true, id);
    for (const arrangement of ['wall', 'strip']) assert.equal(matchesShowIf(input.showIf, { arrangement }), false, id);
  }
  const captionInput = model.find(i => i.id === 'caption')!;
  assert.equal(matchesShowIf(captionInput.showIf, { arrangement: 'wall' }), false);
  for (const arrangement of ['pair', 'strip']) assert.equal(matchesShowIf(captionInput.showIf, { arrangement }), true);
  assert.equal(model.find(i => i.id === 'caption')!.maxLength, 80);
  rt.destroy();
});

test('minimum notice preserves other input notices and clears on recovery', { skip: SKIP }, async () => {
  const host = baseHost({ tokens: { resolve: async () => '#888888' } });
  const values = { logos: pairLogos, arrangement: 'pair', trim: false, ground: 'surface', background: '#888888', headingColor: '#888888', inkColor: '#888888' };
  const rt = await createRuntime(tool, host, values as Record<string, InputValue>, { canvasSize: { width: 110, height: 110 } });
  const warning = { tone: 'warning', text: 'A logo would be too small to read at this size. Use a larger size or fewer logos.' };
  assert.deepEqual(rt.getNotices().arrangement, warning);
  const { arrangement: _arrangement, ...other } = rt.getNotices();
  assert.ok(other.ground, 'surface notice survives');
  assert.equal(images(rt.getHydrated() as string).length, 0);
  await rt.setCanvasSize({ width: 1200, height: 628 });
  assert.deepEqual(rt.getNotices(), other);
  await rt.setCanvasSize({ width: 110, height: 110 });
  await rt.setInput('arrangement', 'strip');
  assert.deepEqual(rt.getNotices().arrangement, warning);
  await rt.setCanvasSize({ width: 114, height: 114 });
  assert.deepEqual(rt.getNotices().arrangement, warning);
  await rt.setInput('logos', [pairLogos[0]!] as InputValue);
  assert.deepEqual(rt.getNotices(), other);
  await rt.setCanvasSize({ width: 100, height: 100 });
  assert.deepEqual(rt.getNotices().arrangement, warning);
  await rt.setInput('arrangement', 'wall');
  assert.deepEqual(rt.getNotices(), other);
  rt.destroy();
});

test('small marks refuse exports at the actual size, and a larger export can recover', { skip: SKIP }, async () => {
  const values = { logos: pairLogos, arrangement: 'pair', trim: false };
  await assert.rejects(exportAt(values, { width: 110, height: 110 }), /Lolly Demo's mark would be drawn [\d.]+ px tall\. That is too small to read\. Use a larger size or fewer logos\./);
  await assert.rejects(exportAt(values, {}, { width: 110, height: 110 }), /That is too small to read/);
  const recovered = await exportAt({ ...values, logos: pairLogos.map(row => ({ ...row, filter: 'grayscale' })) }, { width: 1200, height: 628 }, { width: 110, height: 110 });
  assert.equal(images(recovered.written).length, 2);
  assert.match(recovered.written, /id="lw-grey"/);
  assert.equal([...recovered.written.matchAll(/filter="url\(#lw-grey\)"/g)].length, 2);
  assert.equal(recovered.after, recovered.before);
  const small = lockupParts((await exportAt({ ...values, caption: 'Partner' }, { width: 200, height: 200 })).written);
  assert.equal(small.rules[0]!.h > small.rules[0]!.w ? small.rules[0]!.w : small.rules[0]!.h, 1);
  assert.equal(small.caption!.size, 12);
});

test('the wall is one <svg> at the canvas size, so it exports with no browser', { skip: SKIP }, async () => {
  assert.equal(tool.manifest.render.width, 1280);
  assert.equal(tool.manifest.render.height, 720);
  const html = await mount({ logos: [{ logo: svgLogo('a.svg') }], balance: false });
  assert.match(html.trimStart(), /^<svg class="lw-svg"[^>]*viewBox="0 0 1280 720"[^>]*width="1280" height="720"/);
  // The empty-state invite never reaches a file: it is an HTML layer marked
  // data-export-hide, and it is absent once a logo is on the wall.
  assert.doesNotMatch(html, /lw-empty/);
  const empty = await mount({});
  assert.match(empty, /class="lw-empty-layer" data-export-hide/);
  assert.match(empty.trimStart(), /^<svg class="lw-svg"/);
});

test('an untiered wall places logos where the old CSS grid did', { skip: SKIP }, async () => {
  const logos = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ logo: svgLogo(n + '.svg') }));
  logos[4] = { ...logos[4], presence: 'hero' } as typeof logos[4];
  const html = await mount({ logos });
  const boxes = images(html);
  assert.equal(boxes.length, 5);
  // 4 columns of (1280 - 2x48 - 3x32) / 4 = 272; 2 rows of (720 - 2x48 - 32) / 2 = 296.
  near(boxes[0]!.x, 48, 'cell 1 x'); near(boxes[0]!.y, 48, 'cell 1 y');
  near(boxes[0]!.w, 272, 'cell 1 w'); near(boxes[0]!.h, 296, 'cell 1 h');
  near(boxes[3]!.x, 48 + 3 * (272 + 32), 'cell 4 x');
  // Hero is x1.6 on both axes, centred on its cell (row 2, column 1), spilling past the cell.
  near(boxes[4]!.w, 272 * 1.6, 'hero w'); near(boxes[4]!.h, 296 * 1.6, 'hero h');
  near(boxes[4]!.x, 48 + (272 - 272 * 1.6) / 2, 'hero x');
  near(boxes[4]!.y, 48 + 296 + 32 + (296 - 296 * 1.6) / 2, 'hero y');
  assert.deepEqual(boxes.map((b) => b.index), [0, 1, 2, 3, 4]);
  assert.match(html, /preserveAspectRatio="xMidYMid meet"/);
});

test('greyscale and opacity travel as SVG, and a block without an image leaves no gap', { skip: SKIP }, async () => {
  const html = await mount({ logos: [{ logo: svgLogo('a.svg'), filter: 'grayscale', opacity: 0.5 }, { logo: null }, { logo: svgLogo('b.svg') }] });
  assert.match(html, /<filter id="lw-grey" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"\/><\/filter>/);
  const tags = [...html.matchAll(/<image\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(tags.length, 2);
  assert.match(tags[0]!, /opacity="0.5"/);
  assert.match(tags[0]!, /filter="url\(#lw-grey\)"/);
  assert.doesNotMatch(tags[1]!, /filter=/);
  assert.deepEqual(images(html).map((b) => b.index), [0, 2]);
});

test('step & repeat offsets brick rows by half a cell and clips at the padding', { skip: SKIP }, async () => {
  const html = await mount({ logos: [{ logo: svgLogo('a.svg') }, { logo: svgLogo('b.svg') }], repeat: 'brick', repeatRows: 3, balance: false });
  assert.match(html, /<clipPath id="lw-clip"><rect x="48" y="48" width="1184" height="624"\/><\/clipPath>/);
  assert.match(html, /<g clip-path="url\(#lw-clip\)">/);
  const boxes = images(html);
  assert.equal(boxes.length, 4 + 5 + 4);
  // Row 2 is shifted left by half a cell plus half a gap, (272 + 32) / 2 = 152, and
  // carries one more cell so both cropped edges stay filled.
  near(boxes[4]!.x, 48 - 152, 'offset row x');
  near(boxes[8]!.x + boxes[8]!.w, 48 + 1184 + 152, 'offset row reaches past the right edge');
  // Every row draws its logos at the same size (an offset row used to be about 14%
  // larger), so each offset cell sits centred under the gap between the two cells above.
  for (const b of boxes) {
    near(b.w, 272, 'cell width');
    near(b.h, boxes[0]!.h, 'cell height');
  }
  for (let c = 0; c < 4; c++) {
    near(boxes[4 + c + 1]!.x + 136, boxes[c]!.x + 272 + 16, `offset cell ${c + 1} centred under the gap`);
  }
});

test('tiers group the wall in first-appearance order, under headings', { skip: SKIP }, async () => {
  const logos = [
    { logo: svgLogo('g1.svg'), tier: 'Gold partners' },
    { logo: svgLogo('s1.svg'), tier: 'Silver' },
    { logo: svgLogo('g2.svg'), tier: '  gold   PARTNERS ' },   // same tier: case and spacing ignored
    { logo: svgLogo('s2.svg'), tier: 'Silver' },
    { logo: svgLogo('n1.svg'), tier: '' },                     // a blank tier is its own group, with no heading
  ];
  const html = await mount({ logos, balance: false });
  assert.deepEqual(headings(html), ['Gold partners', 'Silver']);
  const boxes = images(html);
  assert.deepEqual(boxes.map((b) => b.label), ['g1.svg', 'g2.svg', 's1.svg', 's2.svg', 'n1.svg']);
  // Click-to-focus still finds each logo's own block.
  assert.deepEqual(boxes.map((b) => b.index), [0, 2, 1, 3, 4]);
  // Step down: Gold fits 4 across, Silver 5, the blank group 6, so each lower tier's
  // cells are narrower; rows are centred.
  const goldW = boxes[0]!.w, silverW = boxes[2]!.w, restW = boxes[4]!.w;
  near(goldW, (1184 - 3 * 32) / 4, 'gold cell');
  near(silverW, (1184 - 4 * 32) / 5, 'silver cell');
  near(restW, (1184 - 5 * 32) / 6, 'last cell');
  near(boxes[0]!.x, 48 + (1184 - (2 * goldW + 32)) / 2, 'gold row centred');
  assert.ok(boxes[0]!.y < boxes[2]!.y && boxes[2]!.y < boxes[4]!.y, 'tiers stack top to bottom');
  // The heading takes the brand's text colour input, as a fill the paint binding can follow.
  assert.match(html, /<text class="lw-heading"[^>]*text-anchor="middle"[^>]*fill="[^"]+"/);
});

test('tier headings and tier sizes follow their inputs', { skip: SKIP }, async () => {
  const logos = [{ logo: svgLogo('a.svg'), tier: 'Gold' }, { logo: svgLogo('b.svg'), tier: 'Silver' }];
  const off = await mount({ logos, tierHeadings: false, balance: false });
  assert.deepEqual(headings(off), []);
  const even = images(await mount({ logos, tierSizing: 'even', balance: false }));
  near(even[0]!.w, even[1]!.w, 'same size across tiers');
  // Step & repeat ignores tiers: a backdrop cycles the set in its own order.
  const repeat = await mount({ logos, repeat: 'grid', balance: false });
  assert.deepEqual(headings(repeat), []);
});

test('an untiered wall is unchanged by the tier inputs', { skip: SKIP }, async () => {
  const logos = ['a', 'b', 'c'].map((n) => ({ logo: svgLogo(n + '.svg') }));
  const plain = images(await mount({ logos, balance: false }));
  const toggled = images(await mount({ logos, balance: false, tierHeadings: false, tierSizing: 'even' }));
  assert.deepEqual(toggled, plain);
});

/**
 * Export the wall from a real DOM node, the way a shell does: hydrate into a node,
 * hand the node to runtime.export and keep the <svg> the shell would have written.
 * `after` is the node once the export is done, and `kept` says whether the logo
 * elements the canvas drew are the same elements afterwards.
 */
async function exportAt(values: Record<string, unknown>, opts: Record<string, unknown>, canvasSize?: { width: number; height: number }) {
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="c"></div></body></html>');
  const node = dom.window.document.getElementById('c')!;
  let written = '';
  const host = baseHost({
    export: { render: async (n: Element) => { written = n.querySelector('svg')!.outerHTML; return new Blob([written]); } },
  });
  const rt = await createRuntime(tool, host, values as Record<string, InputValue>, canvasSize ? { canvasSize } : {});
  node.innerHTML = rt.getHydrated() as string;
  const before = node.innerHTML;
  const drawn = [...node.querySelectorAll('image')];
  await rt.export(node as unknown as Element, 'svg', { embedMeta: false, ...opts });
  const now = [...node.querySelectorAll('image')];
  return { written, before, after: node.innerHTML, kept: drawn.length === now.length && drawn.every((el, i) => el === now[i]) };
}

const viewBoxOf = (svg: string) => /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number);
// A restaged export puts its copies in without the template's line breaks; the
// markup between the tags is what has to match.
const tight = (svg: string) => svg.replace(/>\s+</g, '><');

test('an export at another shape lays the wall out again to fill it', { skip: SKIP }, async () => {
  const logos = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ logo: svgLogo(n + '.svg') }));
  const tall = await exportAt({ logos, balance: false }, { width: 1080, height: 1920 });
  // The frame keeps the canvas's area and takes the export's shape: 1080 x 1920 is
  // 720 x 1280, so padding, gaps and logos keep their size against the picture.
  assert.deepEqual(viewBoxOf(tall.written), [0, 0, 720, 1280]);
  const boxes = images(tall.written);
  assert.equal(boxes.length, 5);
  // Four columns on the wide canvas become two in the tall frame: 3 rows of 2.
  const cw = (720 - 96 - 32) / 2, ch = (1280 - 96 - 2 * 32) / 3;
  near(boxes[0]!.w, cw, 'cell w'); near(boxes[0]!.h, ch, 'cell h');
  near(boxes[1]!.x, 48 + cw + 32, 'second column');
  near(boxes[2]!.x, 48, 'third logo starts row 2'); near(boxes[2]!.y, 48 + ch + 32, 'row 2 y');
  near(boxes[4]!.y + boxes[4]!.h, 1280 - 48, 'the last row reaches the bottom padding');
  // The canvas is put back as it was drawn, the same elements and the same markup.
  assert.equal(tall.after, tall.before);
  assert.ok(tall.kept, 'the drawn logo elements are back in place');
});

test('an A4 export lays tiers and headings out on the page', { skip: SKIP }, async () => {
  const logos = [
    { logo: svgLogo('g1.svg'), tier: 'Gold' }, { logo: svgLogo('g2.svg'), tier: 'Gold' },
    { logo: svgLogo('s1.svg'), tier: 'Silver' }, { logo: svgLogo('s2.svg'), tier: 'Silver' }, { logo: svgLogo('s3.svg'), tier: 'Silver' },
  ];
  const page = await exportAt({ logos, balance: false }, { width: '210mm', height: '297mm' });
  const [, , w, h] = viewBoxOf(page.written);
  near(w! / h!, 210 / 297, 'the page shape');
  assert.ok(Math.abs(w! * h! / (1280 * 720) - 1) < 1e-4, 'the canvas area');
  const heads = [...page.written.matchAll(/<text class="lw-heading"[^>]*\sx="([^"]+)"[^>]*\sy="([^"]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(heads.length, 2);
  for (const [x] of heads) near(x!, w! / 2, 'heading centred on the page');
  const boxes = images(page.written);
  assert.equal(boxes.length, 5);
  for (const b of boxes) assert.ok(b.x >= 48 - 0.01 && b.x + b.w <= w! - 48 + 0.01, 'inside the side padding');
  assert.ok(heads[1]![1]! > boxes[1]!.y + boxes[1]!.h, 'the Silver heading sits below the Gold row');
  assert.equal(page.after, page.before);
});

test('an export at the canvas shape is the canvas as drawn', { skip: SKIP }, async () => {
  const logos = ['a', 'b', 'c'].map((n) => ({ logo: svgLogo(n + '.svg') }));
  for (const opts of [{}, { width: 1920, height: 1080 }, { width: 2560 }]) {
    const r = await exportAt({ logos, balance: false }, opts);
    assert.equal(r.written, /<svg[\s\S]*<\/svg>/.exec(r.before)![0], JSON.stringify(opts));
  }
});

test('a backdrop exported at another shape adapts its rows and its clip', { skip: SKIP }, async () => {
  const r = await exportAt({ logos: [{ logo: svgLogo('a.svg') }, { logo: svgLogo('b.svg') }], repeat: 'brick', repeatRows: 6, balance: false }, { width: 1080, height: 1920 });
  assert.ok(r.written.includes('<clipPath id="lw-clip"><rect x="48" y="48" width="624" height="1184">'), 'the clip follows the frame');
  const boxes = images(r.written);
  // 2 columns and 11 rows: brick rows alternate 2 and 3 logos.
  assert.equal(boxes.length, 6 * 2 + 5 * 3);
  for (const b of boxes) near(b.w, boxes[0]!.w, 'every row the same size');
  assert.equal(r.after, r.before);
});

test('a canvas of another shape draws the wall the export used to restage', { skip: SKIP }, async () => {
  assert.equal(tool.manifest.render.followsCanvasSize, true, 'the engine re-runs the wall when the size changes');
  const logos = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ logo: svgLogo(n + '.svg') }));
  // A 1.6.0-style export: a 16:9 canvas laid out again for 1080 x 1920 in beforeExport.
  const restaged = await exportAt({ logos, balance: false }, { width: 1080, height: 1920 });
  // The canvas told its size at mount draws that wall live, and its export moves nothing.
  const live = await exportAt({ logos, balance: false }, { width: 1080, height: 1920 }, { width: 1080, height: 1920 });
  assert.deepEqual(viewBoxOf(live.before), [0, 0, 720, 1280], 'the live canvas is the tall frame');
  assert.equal(tight(live.written), tight(restaged.written), 'the live wall is the wall the export wrote');
  assert.equal(live.written, /<svg[\s\S]*<\/svg>/.exec(live.before)![0], 'nothing restaged');
  assert.ok(live.kept);
  // A4: tiers and headings on the page, live.
  const tiered = [
    { logo: svgLogo('g1.svg'), tier: 'Gold' }, { logo: svgLogo('g2.svg'), tier: 'Gold' },
    { logo: svgLogo('s1.svg'), tier: 'Silver' }, { logo: svgLogo('s2.svg'), tier: 'Silver' }, { logo: svgLogo('s3.svg'), tier: 'Silver' },
  ];
  const a4 = { width: 210 * 96 / 25.4, height: 297 * 96 / 25.4 };
  const page = await exportAt({ logos: tiered, balance: false }, { width: '210mm', height: '297mm' }, a4);
  const pageOld = await exportAt({ logos: tiered, balance: false }, { width: '210mm', height: '297mm' });
  assert.equal(tight(page.written), tight(pageOld.written), 'the A4 page is the page 1.6.0 exported');
  assert.equal(page.written, /<svg[\s\S]*<\/svg>/.exec(page.before)![0]);
  assert.deepEqual(headings(page.before), ['Gold', 'Silver']);
});

test('a change of canvas size lays the wall out again, live', { skip: SKIP }, async () => {
  const logos = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ logo: svgLogo(n + '.svg') }));
  const rt = await createRuntime(tool, baseHost(), { logos, balance: false } as Record<string, InputValue>);
  const wide = rt.getHydrated() as string;
  assert.deepEqual(viewBoxOf(wide), [0, 0, 1280, 720]);
  await rt.setCanvasSize({ width: 1080, height: 1920 });
  const tall = rt.getHydrated() as string;
  assert.deepEqual(viewBoxOf(tall), [0, 0, 720, 1280]);
  // Four columns on the wide canvas become two in the tall frame: 3 rows of 2.
  const boxes = images(tall);
  const cw = (720 - 96 - 32) / 2;
  near(boxes[0]!.w, cw, 'cell w');
  near(boxes[2]!.x, 48, 'third logo starts row 2');
  // The same shape at another size is the manifest's frame, and back again.
  await rt.setCanvasSize({ width: 1920, height: 1080 });
  assert.equal(rt.getHydrated(), wide);
  await rt.setCanvasSize(null);
  assert.equal(rt.getHydrated(), wide);
  rt.destroy();
});

test('an export at another shape than the canvas still lays the wall out for it', { skip: SKIP }, async () => {
  const logos = ['a', 'b', 'c'].map((n) => ({ logo: svgLogo(n + '.svg') }));
  // A tall canvas exported at 16:9 (a batch row asking for a size of its own).
  const r = await exportAt({ logos, balance: false }, { width: 1920, height: 1080 }, { width: 1080, height: 1920 });
  assert.deepEqual(viewBoxOf(r.before), [0, 0, 720, 1280]);
  assert.deepEqual(viewBoxOf(r.written), [0, 0, 1280, 720]);
  const plain = await exportAt({ logos, balance: false }, {});
  assert.equal(tight(r.written), tight(/<svg[\s\S]*<\/svg>/.exec(plain.before)![0]), 'the 16:9 wall, as a 16:9 canvas draws it');
  assert.equal(r.after, r.before, 'the tall canvas is put back');
});

test('with no canvas the wall renders and names the steps it skipped', { skip: SKIP }, async () => {
  const logs: string[] = [];
  const html = await mount({ logos: [{ logo: svgLogo('a.svg') }, { logo: pngLogo('b.png'), vectorize: true }] }, logs);
  assert.equal(images(html).length, 2, 'both logos drawn as pictures');
  const all = logs.join('\n');
  assert.match(all, /Trim margins needs pixel access/);
  assert.match(all, /Remove white backgrounds needs pixel access/);
  assert.match(all, /Balance sizes needs pixel access/);
  assert.match(all, /Render as vector needs pixel access to trace an image logo[^\n]*1 image logo stays a picture/);
});

test('block values typed as text read as words', { skip: SKIP }, async () => {
  // The compact link form and a CSV import carry every field as a string.
  const html = await mount({ logos: [{ logo: svgLogo('a.svg'), vectorize: 'false', opacity: '', scale: '', presence: '' }], balance: false });
  const [box] = images(html);
  assert.ok(box, 'a "false" vectorize keeps the picture');
  near(box!.w, 272, 'an empty Size % is the default 100');
  assert.doesNotMatch(html, /opacity=/, 'an empty opacity is the default 1');
});

test('the example looks draw the tool\'s own placeholder files', { skip: SKIP }, async () => {
  // The gallery tile and its looks render from manifest.examples. Every picture in
  // them is one of community/logo-wall/assets/*.svg, named by its path (a tool
  // asset id, packages/node-shell/src/tool-asset-id.ts), and every file there is
  // used, so a renamed or orphaned file fails here.
  const dir = join(COMMUNITY, 'logo-wall', 'assets');
  const files = (await readdir(dir)).filter((n) => n.endsWith('.svg')).sort();
  assert.ok(files.length >= 8, 'a wall needs a pile of placeholder logos');
  const used = new Set<string>();
  const looks = tool.manifest.examples as { values: { logos: { logo: { id: string } }[] } }[];
  assert.ok(looks.length >= 1);
  for (const look of looks) {
    for (const row of look.values.logos) {
      const m = /^\/tools\/logo-wall\/assets\/([a-z0-9-]+\.svg)$/.exec(row.logo.id);
      assert.ok(m && files.includes(m[1]!), `${row.logo.id} is one of the tool's placeholder files`);
      used.add(m![1]!);
    }
  }
  assert.deepEqual([...used].sort(), files, 'every placeholder file is used');
  for (const name of files) {
    const svg = await readFile(join(dir, name), 'utf8');
    assert.match(svg, /<title>Placeholder logo<\/title>/, name);
    assert.doesNotMatch(svg, /<(text|image|use|style|script)\b|href=/, `${name} is outlines only`);
  }
  // The first look is a tiered wall: it renders with its headings, in this host too.
  const html = await mount(looks[0]!.values as Record<string, unknown>);
  assert.deepEqual(headings(html), ['Gold partners', 'Silver partners', 'Supporters']);
  assert.equal(images(html).length, looks[0]!.values.logos.length);
});

test('a catalog or remote logo is carried as its own bytes', { skip: SKIP }, async () => {
  const bytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>');
  const host = baseHost({
    assets: {
      get: async (id: string) => ({ id, url: '/catalog/assets/' + id + '.svg', type: 'vector', format: 'svg' }),
      bytes: async () => bytes,
    },
  });
  const rt = await createRuntime(tool, host, { logos: [{ logo: { source: 'library', id: 'acme/logo', _unresolved: true } }], balance: false });
  const html = rt.getHydrated() as string;
  assert.match(html, /href="data:image\/svg\+xml;base64,/);
  assert.doesNotMatch(html, /\/catalog\/assets\//);
});

/** The `font-family` attribute each tier heading carries, in document order. */
function headingFaces(html: string): string[] {
  return [...html.matchAll(/<text class="lw-heading"[^>]*\sfont-family="([^"]*)"/g)].map((m) => m[1]!.replace(/&#x27;/g, "'"));
}

/** A host whose design system answers font.<role> from `faces`; any other role is unset. */
function tokenHost(faces: Record<string, unknown>) {
  return baseHost({
    tokens: {
      resolve: async (ref: string) => {
        const role = /^\{font\.([a-z]+)\}$/.exec(ref)?.[1];
        if (role && role in faces) return faces[role];
        throw new Error(`unresolved token ${ref}`);
      },
    },
  });
}

test('tier headings are set in the design system\'s heading face, never a bare generic family', { skip: SKIP }, async () => {
  const values = { logos: [{ logo: svgLogo('a.svg'), tier: 'Gold' }, { logo: svgLogo('b.svg'), tier: 'Silver' }], balance: false };
  const faces = async (host: unknown) => headingFaces((await createRuntime(tool, host as never, values as Record<string, InputValue>)).getHydrated() as string);

  // A design system with a heading face (lolly-demo's Outfit) sets the headings in it,
  // with its text face and then SUSE behind it, the order the shell's --font-display
  // and --font-brand fall back in. The CLI outlines the headings from this attribute.
  assert.deepEqual(await faces(tokenHost({ display: 'Outfit', brand: 'SUSE' })), ['Outfit, SUSE, sans-serif', 'Outfit, SUSE, sans-serif']);
  // With no heading face the text face sets them.
  assert.deepEqual(await faces(tokenHost({ brand: 'Inter' })), ['Inter, SUSE, sans-serif', 'Inter, SUSE, sans-serif']);
  // A DTCG fontFamily array keeps its order; a name with a space or a digit is quoted;
  // a generic family inside the token is dropped, so it can never lead the list.
  assert.deepEqual((await faces(tokenHost({ display: ['Source Sans 3', 'sans-serif'], brand: 'serif' })))[0], "'Source Sans 3', SUSE, sans-serif");
  // A design system with no type tokens (one derived from a colour, as the landing's
  // covers install), and a host with no tokens at all, still get SUSE, the face the
  // shell sets everything in. A bare "sans-serif" was the bug: the canvas and every
  // export then drew the headings in whatever generic face the viewer had.
  for (const host of [tokenHost({}), baseHost()]) {
    for (const face of await faces(host)) {
      assert.equal(face, 'SUSE, sans-serif');
    }
  }
});

test('the canvas and the web export read the heading face from the shell\'s font variables', { skip: SKIP }, async () => {
  // The web shell sets the headings by this rule, which follows a design system the
  // person installs, and the web export reads the computed face from it to outline or
  // label the headings.
  const css = await fetchFile('logo-wall/styles.css');
  const rule = /\.lw-svg text\.lw-heading\s*\{([^}]*)\}/.exec(css);
  assert.ok(rule, 'styles.css sets the tier headings');
  assert.match(rule![1]!, /font-family:\s*var\(--font-display,\s*var\(--font-brand,\s*'SUSE'/);
  // Convert paths is offered for the wall's vector exports, so the web SVG can carry the
  // headings as outlines of that face (the CLI outlines by default).
  const rt = await createRuntime(tool, baseHost(), { logos: [{ logo: svgLogo('a.svg'), tier: 'Gold' }] } as Record<string, InputValue>);
  assert.ok(rt.getModel().some((i: { id: string }) => i.id === 'convertPaths'), 'the Convert paths export option is offered');
});

test('choosing a ground turns Transparent background off, and a hand-set one is kept', { skip: SKIP }, async () => {
  const ground = (html: string) => /<rect x="0" y="0" width="1280" height="720" fill="(#[\da-f]{6})"/i.exec(html)?.[1] ?? null;
  const clear = (rt: { getModel(): Array<{ id: string; value: unknown }> }) => rt.getModel().find((i) => i.id === 'transparentBg')!.value;
  const logos = [{ logo: svgLogo('a.svg') }, { logo: svgLogo('b.svg') }];
  for (const arrangement of ['wall', 'pair', 'strip']) {
    // Nothing chosen: no ground, as every earlier version drew.
    const plain = await createRuntime(tool, baseHost(), { logos, arrangement } as Record<string, InputValue>);
    assert.equal(ground(plain.getHydrated() as string), null, `${arrangement}: no ground by default`);
    assert.equal(clear(plain), true);
    // A colour treatment chosen in the sidebar paints the ground and shows the switch off.
    await plain.setInput('ground', 'ink');
    assert.ok(ground(plain.getHydrated() as string), `${arrangement}: choosing a treatment paints the ground`);
    assert.equal(clear(plain), false, 'the Transparent background control follows');
    // Turning Transparent background on by hand is kept through a later ground change.
    await plain.setInput('transparentBg', true);
    assert.equal(ground(plain.getHydrated() as string), null);
    await plain.setInput('ground', 'lead');
    await plain.setInput('background', '#ffcc00');
    assert.equal(ground(plain.getHydrated() as string), null, `${arrangement}: a hand-set clear ground stays clear`);
    plain.destroy();

    // A ground that arrives with the first values (a link, a terminal flag).
    const chosen: Array<Record<string, InputValue>> = [{ ground: 'tint' }, { ground: 'lead' }, { ground: 'ink' }, { ground: 'surface' }, { background: '#ffcc00' }];
    for (const values of chosen) {
      const rt = await createRuntime(tool, baseHost(), { logos, arrangement, ...values } as Record<string, InputValue>);
      assert.ok(ground(rt.getHydrated() as string), `${arrangement}: ${JSON.stringify(values)} paints a ground`);
      assert.equal(clear(rt), false);
      rt.destroy();
    }
    const exact = await createRuntime(tool, baseHost(), { logos, arrangement, ground: 'surface', background: '#ffcc00' } as Record<string, InputValue>);
    assert.equal(ground(exact.getHydrated() as string), '#ffcc00', `${arrangement}: Surface draws the chosen colour`);
    exact.destroy();
    const kept = await createRuntime(tool, baseHost(), { logos, arrangement, ground: 'ink', transparentBg: true } as Record<string, InputValue>);
    assert.equal(ground(kept.getHydrated() as string), null, `${arrangement}: both set, the clear ground is kept`);
    kept.destroy();
  }
});

test('a background the treatment does not draw carries a notice', { skip: SKIP }, async () => {
  const logos = [{ logo: svgLogo('a.svg') }];
  const rt = await createRuntime(tool, baseHost(), { logos, ground: 'ink', background: '#ffcc00' } as Record<string, InputValue>);
  assert.equal(rt.getNotices().background?.tone, 'info');
  assert.match(rt.getNotices().background!.text, /This colour is not drawn/);
  await rt.setInput('ground', 'surface');
  assert.equal(rt.getNotices().background, undefined, 'Surface draws the colour, so the notice goes');
  rt.destroy();
  const untouched = await createRuntime(tool, baseHost(), { logos, ground: 'ink' } as Record<string, InputValue>);
  assert.equal(untouched.getNotices().background, undefined, 'no notice for a background nobody chose');
  untouched.destroy();
});
