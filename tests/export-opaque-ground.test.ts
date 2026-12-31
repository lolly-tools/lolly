// SPDX-License-Identifier: MPL-2.0
/**
 * A JPG or BMP of a picture with clear parts comes out on white.
 *
 * Run with:
 *   node --import ./tests/css-stub.mjs --test tests/export-opaque-ground.test.ts
 *
 * JPEG has no transparency, and a canvas encoder paints a clear pixel black. Tools that
 * open on a clear stage (the mascots, Chart) therefore handed out their JPG in a black
 * box. A BMP could hold alpha, but browsers and macOS do not read that byte and showed
 * the same box. The export lays white paper under what the tool left clear. The picture
 * of a tool that paints its own ground does not change by a single byte.
 *
 * The export entry and its renderers are the real ones, and so is the JPEG encoder: Skia's,
 * through @napi-rs/canvas, which treats clear pixels as a browser does. Only the capture
 * is a stand-in, because dom-to-image needs a page. tests/design-frame-export-bg.browser.test.ts
 * runs the same case in a real browser.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCanvasAvailable } from '../packages/node-shell/src/canvas.ts';
import { decodeBmp, encodeBmp } from '../engine/src/bmp.ts';
import { pqEncode } from '../engine/src/hdr.ts';
import { scanJpegSegments } from '../engine/src/jpeg-segments.ts';
import { createExportAPI, __setDomToImageForTest } from '../shells/web/src/bridge/export.ts';
import type { ExportOpts, WebHost } from '../shells/web/src/bridge/export-shared.ts';

const skip = !isCanvasAvailable() && '@napi-rs/canvas is not installed here';
const W = 64, H = 48;
type Rgb = [number, number, number];
type Draw = (ctx: CanvasRenderingContext2D) => void;

const canvasModule = async (): Promise<any> => import('@napi-rs/canvas' as string);

/** A dark figure in the middle with a soft shadow below, and nothing round the two. */
const FIGURE: Draw = (ctx) => {
  ctx.fillStyle = '#363b54'; ctx.fillRect(16, 8, 32, 24);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'; ctx.fillRect(16, 32, 32, 8);
};
/** The same figure on a ground the tool painted itself. */
const GROUNDED: Draw = (ctx) => { ctx.fillStyle = '#d6dfde'; ctx.fillRect(0, 0, W, H); FIGURE(ctx); };

/** The picture alone, without the headers written round it afterwards (DPI, colour profile). */
function picture(bytes: Uint8Array): Buffer {
  const headers = scanJpegSegments(bytes)!.segments.filter(({ marker }) => marker >= 0xe0 && marker <= 0xef);
  const starts = [0, ...headers.map(({ end }) => end)], ends = [...headers.map(({ start }) => start), bytes.length];
  return Buffer.concat(starts.map((from, i) => bytes.subarray(from, ends[i])));
}

/** Three spots to read back: clear, on the figure, on the shadow. */
const spots = (at: (x: number, y: number) => Rgb): { clear: Rgb; figure: Rgb; shadow: Rgb } =>
  ({ clear: at(4, 4), figure: at(32, 18), shadow: at(32, 37) });

/** The file the export writes for what `draw` paints. */
async function exportAs(format: string, draw: Draw, opts: Partial<ExportOpts> = {}): Promise<Blob> {
  const { createCanvas } = await canvasModule();
  __setDomToImageForTest({
    // What the library does with a `bgcolor`: it fills the canvas, then draws the page.
    toCanvas: async (_node: unknown, o: { width: number; height: number; bgcolor?: string }) => {
      const canvas = createCanvas(o.width, o.height), ctx = canvas.getContext('2d');
      if (o.bgcolor) { ctx.fillStyle = o.bgcolor; ctx.fillRect(0, 0, o.width, o.height); }
      draw(ctx);
      return canvas;
    },
  });
  const g = globalThis as Record<string, unknown>;
  const saved = { document: g.document, window: g.window };
  g.document = { fonts: { ready: Promise.resolve() }, createElement: () => createCanvas(1, 1) };
  g.window = {};
  try {
    const node = {
      getBoundingClientRect: () => ({ width: W, height: H, x: 0, y: 0, top: 0, left: 0, right: W, bottom: H }),
      querySelectorAll: () => [] as unknown[], querySelector: () => null, matches: () => false,
    } as unknown as Element;
    return await createExportAPI({ log: () => {} } as unknown as WebHost).render(node, format, { width: W, height: H, ...opts });
  } finally {
    __setDomToImageForTest(null);
    Object.assign(g, saved);
  }
}

async function exportJpg(draw: Draw, opts: Partial<ExportOpts> = {}): Promise<ReturnType<typeof spots> & { data: Buffer }> {
  const blob = await exportAs('jpg', draw, opts);
  assert.equal(blob.type, 'image/jpeg');
  const { createCanvas, loadImage } = await canvasModule();
  const data = picture(new Uint8Array(await blob.arrayBuffer())), read = createCanvas(W, H).getContext('2d');
  read.drawImage(await loadImage(data), 0, 0);
  return { data, ...spots((x, y) => [...read.getImageData(x, y, 1, 1).data].slice(0, 3) as Rgb) };
}

/** JPEG moves a flat colour by a level or two. */
const near = (actual: Rgb, expected: Rgb, label: string): void =>
  assert.ok(actual.every((v, i) => Math.abs(v - expected[i]!) <= 5), `${label}: got ${actual}, expected about ${expected}`);

/** What the encoder alone makes of a picture. */
async function encoded(draw: Draw, quality: number): Promise<Buffer> {
  const canvas = (await canvasModule()).createCanvas(W, H);
  draw(canvas.getContext('2d'));
  const blob: Blob = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', quality); });
  return picture(new Uint8Array(await blob.arrayBuffer()));
}

test('the encoder alone paints clear pixels black, which is the fault this guards', { skip }, async () => {
  const { createCanvas, loadImage } = await canvasModule();
  const read = createCanvas(W, H).getContext('2d');
  read.drawImage(await loadImage(await encoded(FIGURE, 0.92)), 0, 0);
  assert.ok([...read.getImageData(4, 4, 1, 1).data].slice(0, 3).every((v: number) => v < 8));
});

test('a figure on a clear stage comes out of a JPG on white', { skip }, async () => {
  for (const [label, opts] of [
    ['nothing asked for', {}],
    ['a transparent ground asked for', { background: 'transparent' }],
    ['with the pixel mark', { imprint: true }],
  ] as [string, Partial<ExportOpts>][]) {
    const jpg = await exportJpg(FIGURE, opts);
    near(jpg.clear, [255, 255, 255], `${label}, clear`);
    near(jpg.figure, [0x36, 0x3b, 0x54], `${label}, figure`);
    near(jpg.shadow, [127, 127, 127], `${label}, half-clear shadow`);
  }
});

test('a colour that was asked for stays the ground', { skip }, async () => {
  near((await exportJpg(FIGURE, { background: '#1f6f8b' })).clear, [0x1f, 0x6f, 0x8b], 'ground');
});

test('a tool that paints its own ground gets the same picture as before, byte for byte', { skip }, async () => {
  const jpg = await exportJpg(GROUNDED, { quality: 0.8 });
  near(jpg.clear, [0xd6, 0xdf, 0xde], 'its own ground');
  assert.ok(jpg.data.equals(await encoded(GROUNDED, 0.8)), 'the encoder was given the picture as it was drawn');
});

test('a BMP goes out on white in 24 bits, because its readers pass over the alpha', { skip }, async () => {
  const bmp = new Uint8Array(await (await exportAs('bmp', FIGURE)).arrayBuffer());
  assert.equal(new DataView(bmp.buffer).getUint16(28, true), 24, 'bits a pixel');
  const { rgba } = decodeBmp(bmp);
  const { clear, figure, shadow } = spots((x, y) => [...rgba.subarray((y * W + x) * 4, (y * W + x) * 4 + 3)] as Rgb);
  assert.deepEqual([clear, figure], [[255, 255, 255], [0x36, 0x3b, 0x54]]);
  near(shadow, [127, 127, 127], 'half-clear shadow');
});

test('a BMP of a tool that paints its own ground is the same file as before', { skip }, async () => {
  const canvas = (await canvasModule()).createCanvas(W, H), ctx = canvas.getContext('2d');
  GROUNDED(ctx);
  const before = encodeBmp(new Uint8Array(ctx.getImageData(0, 0, W, H).data), W, H);
  assert.ok(Buffer.from(await (await exportAs('bmp', GROUNDED)).arrayBuffer()).equals(before));
});

test('an 8-bit HDR JPG gets paper at ordinary brightness, not at the peak of the screen', { skip }, async () => {
  const jpg = await exportJpg(FIGURE, { hdr: true, depth: 8 });
  const white = Math.round(pqEncode(203) * 255);
  near(jpg.clear, [white, white, white], 'paper as a PQ code');
});
