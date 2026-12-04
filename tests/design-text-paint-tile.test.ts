// SPDX-License-Identifier: MPL-2.0
/**
 * A text layer's gradient fill and outline, and a tiled picture (Lolly Design).
 *
 * Three additive sets of fields on a box row: `textGrad` (the gradient spec a box's `grad`
 * holds, drawn through the words), `textStroke` with `textStrokeW` and `textStrokeAlign`
 * (an outline), and `fit: 'tile'` with `tileW` and `tileAxis` (a picture that repeats).
 * These tests pin the two renderers that have to agree: the tool's own (the markup the
 * canvas, the raster exports and the walkers read) and the engine's drawing operations
 * (the SVG and PDF the app writes, and the page a terminal draws without a browser).
 * A row that sets none of the fields renders what it rendered before.
 *
 * Fixtures are Northwind, an invented organisation.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { inspectDesignV1 } from '../packages/core/src/design-v1.ts';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { compileDesignDraw, describeDesignDrawPictures, designDrawFindings, designTextBlock, layoutDesignDrawText, outlineDesignDrawText, pictureTile } from '../engine/src/design-draw.ts';
import { designDrawSvg } from '../engine/src/design-draw-svg.ts';
import { designDrawPdf, designDrawPdfFindings } from '../engine/src/design-draw-pdf.ts';
import { prepareDesignRaster } from '../engine/src/design-draw-raster.ts';
import type { TextShaperV1 } from '../engine/src/design-text-measure.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

interface Renderer {
  textCss(b: object): string;
  textGradCssFor(b: object): string;
  textPaintCss(b: object, grad: string): string;
  textUnderHtml(b: object, grad: string, shade: string): string;
  mediaHtmlFor(b: object): string;
  deckInexpressible(b: object, byId: object): boolean;
  computePlaced(model: unknown): { textStyle: string[]; mediaHtml: string[]; boxStyle: string[] };
}

/** The tool's renderer, evaluated as the hook evaluates it: plain script with `host` in scope. */
async function renderer(): Promise<Renderer> {
  const source = await readFile(join(ROOT, 'community', 'design', 'hooks.js'), 'utf8');
  const host = { color: makeColorApi(), log: () => {} };
  return new Function('host', `${source}\nreturn { textCss, textGradCssFor, textPaintCss, textUnderHtml, mediaHtmlFor, deckInexpressible, computePlaced };`)(host) as Renderer;
}

/** The input model the hook is handed: one entry per input. */
const model = (boxes: object[]) => [{ id: 'boxes', value: boxes }];

const text = { id: 'word', kind: 'text', x: 20, y: 20, w: 300, h: 100, rot: 0, text: 'NORTHWIND', fontSize: 40, weight: '800', fg: '#102030', align: 'center', valign: 'middle', pad: 8 };
const picture = { id: 'pic', kind: 'image', x: 20, y: 140, w: 200, h: 100, rot: 0, shape: 'rect', image: { id: 'northwind/mark', type: 'image', url: '/catalog/northwind/mark.png' }, fit: 'contain' };

test('a row that sets none of the new fields renders the markup it rendered before', async () => {
  const r = await renderer();
  const before = r.computePlaced(model([text, picture]));
  assert.equal(before.textStyle[0], r.textCss(text), 'a plain text layer adds nothing to its text style');
  assert.ok(!/background|text-stroke|paint-order|filter/.test(before.textStyle[0]!));
  assert.match(before.mediaHtml[1]!, /^<img class="lolly-box-img" /, 'a fitted picture is still an <img>');
  // Fields at their manifest defaults (what a round trip through the editor writes) change nothing either.
  const defaults = { textGrad: '', textStroke: '', textStrokeW: 0, textStrokeAlign: '', tileW: 0, tileAxis: '' };
  const after = r.computePlaced(model([{ ...text, ...defaults }, { ...picture, ...defaults }]));
  assert.deepEqual([after.textStyle, after.mediaHtml, after.boxStyle], [before.textStyle, before.mediaHtml, before.boxStyle]);
});

test('the manifest appends the fields, so every shared link keeps its positions', async () => {
  const manifest = JSON.parse(await readFile(join(ROOT, 'community', 'design', 'tool.json'), 'utf8')) as { inputs: Array<{ id: string; fields: Array<{ id: string; default?: unknown; options?: Array<{ value: string }> }> }> };
  const fields = manifest.inputs.find((i) => i.id === 'boxes')!.fields;
  assert.deepEqual(fields.slice(163, 169).map((f) => [f.id, f.default]), [['textGrad', ''], ['textStroke', ''], ['textStrokeW', 0], ['textStrokeAlign', ''], ['tileW', 0], ['tileAxis', '']]);
  assert.deepEqual(fields.find((f) => f.id === 'fit')!.options!.map((o) => o.value), ['contain', 'cover', 'fill', 'tile'], 'tile joins the fits after the three that shipped');
});

test('gradient words are the text block\'s background shown through the letters', async () => {
  const r = await renderer();
  const row = { ...text, textGrad: 'lin_180_ffe14d-0_ff3d9a-100' };
  const grad = r.textGradCssFor(row);
  assert.match(grad, /^linear-gradient\(180deg, /);
  const css = r.textPaintCss(row, grad);
  assert.equal(css, `background-image:${grad};-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;`);
  assert.equal(r.textGradCssFor({ ...row, textGrad: 'not a gradient' }), '', 'an unreadable spec leaves the text colour');
  // A browser paints a text shadow over that background, so the shadow becomes a drop shadow of the block.
  const shaded = r.computePlaced(model([{ ...row, shadow: 'text', shadowColor: '#00e5ff', shadowX: 8, shadowY: 6, shadowBlur: 10 }])).textStyle[0]!;
  assert.ok(shaded.endsWith('filter:drop-shadow(8px 6px 5px #00e5ff);') && !shaded.includes('text-shadow'), shaded);
  const plain = r.computePlaced(model([{ ...text, shadow: 'text', shadowColor: '#00e5ff', shadowX: 8, shadowY: 6, shadowBlur: 10 }])).textStyle[0]!;
  assert.ok(plain.endsWith('text-shadow:8px 6px 10px #00e5ff;'), 'a flat text layer keeps its text shadow');
});

test('a text outline on flat words is outside by default and centred on request', async () => {
  const r = await renderer();
  const row = { ...text, textStroke: '#e63946', textStrokeW: 6 };
  assert.equal(r.textPaintCss(row, ''), '-webkit-text-stroke:12px #e63946;paint-order:stroke fill;', 'outside: twice the width, under the fill');
  assert.equal(r.textPaintCss({ ...row, textStrokeAlign: 'center' }, ''), '-webkit-text-stroke:6px #e63946;');
  assert.equal(r.textPaintCss({ ...row, textStrokeW: 0 }, ''), '');
  assert.equal(r.textPaintCss({ ...row, textStroke: 'red;position:fixed' }, ''), '', 'a colour that is not a colour draws no outline');
});

test('gradient words draw their outline as an inert copy under the fill, so no stroke crosses the fill', async () => {
  const r = await renderer();
  const grad = 'linear-gradient(90deg, #000 0%, #fff 100%)';
  const row = { ...text, textGrad: 'lin_180_ffe14d-0_ff3d9a-100', textStroke: '#000000', textStrokeW: 6, shadow: 'text', shadowColor: '#00e5ff', shadowX: 8, shadowY: 8, shadowBlur: 0 };
  assert.ok(!r.textPaintCss(row, grad).includes('text-stroke'), 'the filled copy carries no stroke');
  const placed = r.computePlaced(model([row]));
  assert.ok(!/text-stroke|filter|text-shadow/.test(placed.textStyle[0]!), String(placed.textStyle[0]));
  const under = placed.mediaHtml[0]!;
  assert.match(under, /^<div class="lolly-box-under" aria-hidden="true" data-text-under="1" style="position:absolute;inset:0;display:flex;justify-content:center;align-items:center;pointer-events:none;-webkit-user-select:none;user-select:none;">/);
  assert.ok(under.includes('-webkit-text-fill-color:#000000;-webkit-text-stroke:12px #000000;filter:drop-shadow(8px 8px 0px #00e5ff);">NORTHWIND</div></div>'), under);
  assert.ok(!under.includes('lolly-box-text'), 'the copy is not a text block, so the fit pass, the editor and the checks never find the copy');
  assert.ok(under.includes(r.textCss(row)), 'the copy is set in the same type as the words');
  // Centre is not offered on gradient words: the row draws outside all the same.
  assert.equal(r.computePlaced(model([{ ...row, textStrokeAlign: 'center' }])).mediaHtml[0], under);
  // No gradient, no outline or no words: no copy.
  assert.equal(r.computePlaced(model([{ ...row, textGrad: '' }])).mediaHtml[0], '');
  assert.equal(r.computePlaced(model([{ ...row, textStrokeW: 0 }])).mediaHtml[0], '');
  assert.equal(r.textUnderHtml({ ...row, text: '' }, grad, ''), '');
  // Text that arrives a unit at a time cannot keep a still copy under moving letters: one centred stroke.
  const split = r.computePlaced(model([{ ...row, lane: 'seq', start: 0, dur: 2, split: 'word' }]));
  assert.equal(split.mediaHtml[0], '');
  assert.ok(split.textStyle[0]!.includes('-webkit-text-stroke:6px #000000;'), String(split.textStyle[0]));
});

test('a tiled picture is a repeating background at the stated size, anchor and direction', async () => {
  const r = await renderer();
  const html = (extra: object) => r.mediaHtmlFor({ ...picture, fit: 'tile', ...extra });
  assert.equal(html({}), '<div class="lolly-box-img lolly-box-tile" style="background-image:url(&quot;/catalog/northwind/mark.png&quot;);background-repeat:repeat;background-size:auto;background-position:center;"></div>');
  assert.match(html({ tileW: 60, tileAxis: 'x', imgpos: 'left top' }), /background-repeat:repeat-x;background-size:60px auto;background-position:left top;/);
  assert.match(html({ tileAxis: 'y', imageFraming: { x: 25, y: 75, zoom: 300 } }), /background-repeat:repeat-y;background-size:auto;background-position:25% 75%;/);
  const hostile = html({ image: { id: 'x', type: 'image', url: 'a"b\\c);color:red' } });
  assert.ok(hostile.includes('url(&quot;a%22b%5Cc);color:red&quot;)'), 'the address cannot close its own string');
  assert.match(r.mediaHtmlFor({ ...picture, fit: 'tile', image: { id: 'v', type: 'video', url: '/v.mp4' } }), /^<video /, 'a video is not tiled');
});

test('a native deck skips what a deck element cannot carry', async () => {
  const r = await renderer();
  assert.equal(r.deckInexpressible(text, {}), false);
  assert.equal(r.deckInexpressible({ ...text, textGrad: 'lin_90_000000-0_ffffff-100' }, {}), true);
  assert.equal(r.deckInexpressible({ ...text, textStroke: '#000000', textStrokeW: 2 }, {}), true);
  assert.equal(r.deckInexpressible({ ...picture, fit: 'tile' }, {}), true);
});

/** A shaper with fixed advances: half the size per character. */
const shaper: TextShaperV1 = async (run) => {
  const advances = [...run.text].map(() => run.size / 2 + run.tracking);
  return { advances, total: advances.reduce((a, b) => a + b, 0), font: { file: `/fonts/${run.family}.ttf`, variations: { wght: run.weight }, metrics: { upem: 1000, ascent: 980, descent: 280 } } };
};
const emit = { assetHref: (ref: string) => `data:image/png;base64,${ref}`, family: (font: string) => font || 'system-ui', mono: 'monospace', title: 'Northwind' };
const frame = { id: 'f', kind: 'frame', x: 0, y: 0, w: 400, h: 300, bg: '#ffffff' };

async function drawn(rows: object[]) {
  const page = compileDesignDraw([frame, ...rows] as never, { width: 400, height: 300 });
  await layoutDesignDrawText(page, shaper);
  await outlineDesignDrawText(page, async (o) => ({ d: `M0 0H${o.text.length * 10}V-10H0Z` }));
  await describeDesignDrawPictures(page, async () => ({ width: 40, height: 20 }));
  return page;
}

test('the drawing operations carry gradient words over the text block, as real gradients on outlined paths', async () => {
  const before = await drawn([text]);
  const page = await drawn([{ ...text, textGrad: 'lin_180_ffe14d-0_ff3d9a-100' }]);
  const words = page.ops[0]!.words!;
  assert.deepEqual(page.findings, []);
  assert.equal(before.ops[0]!.words!.gradient, undefined);
  assert.equal(before.ops[0]!.words!.paint, undefined);
  // 300 wide box, one 44.8 px line with 8 px of padding above and below, centred down a 100 px box.
  assert.deepEqual(designTextBlock(page.ops[0]!.box, words), words.block);
  assert.deepEqual([words.block!.x, words.block!.w, Math.round(words.block!.h * 100) / 100], [20, 300, 60.8]);
  assert.equal(Math.round(words.block!.y * 100) / 100, 39.6);
  assert.equal(words.paint!.kind, 'linear');
  const svg = designDrawSvg(page, emit);
  const ramp = /<linearGradient id="(lg[a-z0-9]+)" gradientUnits="userSpaceOnUse" x1="170" y1="39.6" x2="170" y2="100.4">/.exec(svg);
  assert.ok(ramp, svg);
  assert.ok(new RegExp(`<path d="M[^"]+" fill="url\\(#${ramp![1]}\\)"/>`).test(svg), 'the run is one path in page coordinates, filled with the block\'s gradient');
  assert.ok(!svg.includes('<image') && !svg.includes('fill="#102030"'), 'no raster, and the flat ink is not drawn');
  assert.equal(designDrawSvg(before, emit).includes('Gradient'), false, 'a flat layer draws no gradient');
  const radial = await drawn([{ ...text, textGrad: 'rad_0_ffe14d-0_ff3d9a-100' }]);
  assert.match(designDrawSvg(radial, emit), /<radialGradient id="lg[a-z0-9]+" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate\(170 70\) scale\(212\.132 42\.9899\)">/);
  assert.deepEqual(designDrawFindings({ ...text, textGrad: 'con_0_ffe14d-0_ff3d9a-100' } as never), ['conic-gradient'], 'a conic gradient on words is reported, as on a box');
});

test('the drawing operations draw the outline under the fill for outside and over the fill for centred', async () => {
  const outside = await drawn([{ ...text, textStroke: '#e63946', textStrokeW: 6 }]);
  assert.deepEqual(outside.ops[0]!.words!.stroke, { color: '#e63946', width: 6, outside: true });
  assert.match(designDrawSvg(outside, emit), /<path d="(M[^"]+)" fill="none" stroke="#e63946" stroke-width="12"\/><path d="\1" fill="#102030"\/>/);
  const centre = await drawn([{ ...text, textStroke: '#e63946', textStrokeW: 6, textStrokeAlign: 'center' }]);
  assert.match(designDrawSvg(centre, emit), /<path d="M[^"]+" fill="#102030" stroke="#e63946" stroke-width="6"\/>/);
  const both = await drawn([{ ...text, textStroke: '#e63946', textStrokeW: 6, textStrokeAlign: 'center', textGrad: 'lin_90_000000-0_ffffff-100' }]);
  assert.equal(both.ops[0]!.words!.stroke!.outside, true, 'gradient words are outlined outside, as the canvas draws its copy under the fill');
  assert.match(designDrawSvg(both, emit), /<path d="(M[^"]+)" fill="none" stroke="#e63946" stroke-width="12"\/><path d="\1" fill="url\(#lg[a-z0-9]+\)"\/>/, 'the stroke is drawn first and the gradient over the stroke');
  const moving = await drawn([{ ...text, textStroke: '#e63946', textStrokeW: 6, textGrad: 'lin_90_000000-0_ffffff-100', lane: 'seq', start: 0, dur: 2, split: 'word' }]);
  assert.equal(moving.ops[0]?.words?.stroke?.outside ?? false, false, 'split text keeps one centred stroke, as on the canvas');
  assert.equal((await drawn([text])).ops[0]!.words!.stroke, undefined);
});

test('the PDF writer clips the gradient to the glyphs and strokes the outline', async () => {
  const page = await drawn([{ ...text, textGrad: 'lin_180_ffe14d-0_ff3d9a-100', textStroke: '#000000', textStrokeW: 4 }]);
  assert.deepEqual(designDrawPdfFindings(page, new Map()), []);
  const file = Buffer.from(designDrawPdf([{ page, pictures: new Map(), size: { w: 300, h: 225 } }])).toString('latin1');
  assert.ok(file.includes('/ShadingType 2'), 'the ramp is a shading, not a picture');
  assert.ok(!file.includes('/Subtype /Image'));
});

test('a tiled picture compiles to its repeat and draws as a real pattern', async () => {
  const page = await drawn([{ ...picture, image: 'bWFyaw', fit: 'tile', tileW: 60, tileAxis: 'x', imgpos: 'left top' }]);
  const pic = page.ops[0]!.picture!;
  assert.deepEqual(pic.tile, { width: 60, axis: 'x' });
  assert.deepEqual(pictureTile(pic, pic.natural!), { rect: { x: 20, y: 140, w: 60, h: 30 }, repeatX: true, repeatY: false });
  const svg = designDrawSvg(page, emit);
  assert.match(svg, /<pattern id="pt[a-z0-9]+" patternUnits="userSpaceOnUse" x="20" y="140" width="60" height="100"><image x="0" y="0" width="60" height="30" href="data:image\/png;base64,bWFyaw" preserveAspectRatio="none"\/><\/pattern>/);
  assert.match(svg, /<rect x="20" y="140" width="200" height="100" fill="url\(#pt[a-z0-9]+\)"\/>/);
  // Centred, at the picture's own size, both ways: one repeat sits in the middle of the box.
  const centred = (await drawn([{ ...picture, image: 'bWFyaw', fit: 'tile' }])).ops[0]!.picture!;
  assert.deepEqual(pictureTile(centred, centred.natural!), { rect: { x: 100, y: 180, w: 40, h: 20 }, repeatX: true, repeatY: true });
  assert.equal((await drawn([{ ...picture, image: 'bWFyaw' }])).ops[0]!.picture!.tile, undefined, 'a fitted picture carries no tile');
  // Without the picture's own size there is no repeat to place, and the page says so.
  const unsized = compileDesignDraw([frame, { ...picture, image: 'bWFyaw', fit: 'tile' }] as never, { width: 400, height: 300 });
  await describeDesignDrawPictures(unsized, async () => null);
  assert.deepEqual(unsized.findings.map((f) => f.feature), ['image-unsized']);
});

test('the pixel compiler refuses gradient or outlined words, so the page goes to a renderer that draws them', async () => {
  for (const extra of [{ textGrad: 'lin_180_ffe14d-0_ff3d9a-100' }, { textStroke: '#000000', textStrokeW: 2 }]) {
    const admission = prepareDesignRaster(await drawn([{ ...text, ...extra }]));
    assert.equal(admission.ok, false);
    assert.ok(admission.findings.some((f) => f.feature === 'raster-text-paint'), JSON.stringify(admission.findings));
  }
});

test('a text gradient with too many stops is reported, as a fill gradient is', () => {
  const stops = Array.from({ length: 14 }, (_, i) => `${i % 2 ? 'ffffff' : '000000'}-${Math.round((i / 13) * 100)}`).join('_');
  const report = inspectDesignV1([{ ...text, textGrad: `lin_90_${stops}` }]);
  assert.ok(report.findings.some((f) => f.id === 'design.gradient.stops-cut' && f.path.endsWith('/textGrad')), JSON.stringify(report.findings));
});
