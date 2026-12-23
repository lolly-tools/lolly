// SPDX-License-Identifier: MPL-2.0
/**
 * lib/logo-backdrop.ts: WCAG relative luminance, CSS color and gradient parsing,
 * Porter-Duff top-down alpha compositing, [0.42, 0.58] hysteresis, image pixel
 * thumbnail sampling (including tainted cross-origin safety and pointer-events:none
 * nested card images), and topbar exclusion.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  HYSTERESIS_DARK_BELOW,
  HYSTERESIS_LIGHT_ABOVE,
  colorsClashInHueAndLightness,
  compositeLayers,
  nextMonoLogoChoice,
  nextSurfaceLook,
  parseCssColor,
  parseGradientColor,
  relativeLuminance,
  sampleBackdropLuminance,
  sampleImageElementAtPoint,
} from './logo-backdrop.ts';

function rectOf(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON() { return {}; },
  };
}

test('relativeLuminance matches WCAG sRGB endpoints and dark-slate vs white surfaces', () => {
  assert.equal(relativeLuminance(0, 0, 0), 0);
  assert.ok(Math.abs(relativeLuminance(255, 255, 255) - 1) < 1e-6);
  // #111827 (slate-900) is well below the 0.42 dark threshold.
  assert.ok(relativeLuminance(0x11, 0x18, 0x27) < 0.03);
  // #f8fafc (slate-50) is well above the 0.58 light threshold.
  assert.ok(relativeLuminance(0xf8, 0xfa, 0xfc) > 0.92);
});

test('parseCssColor handles hex, rgb/rgba, hsl, oklch, oklab, color(srgb) and gradients', () => {
  assert.equal(parseCssColor('transparent'), null);
  assert.equal(parseCssColor('rgba(0, 0, 0, 0)'), null);
  assert.deepEqual(parseCssColor('#112233'), { r: 0x11, g: 0x22, b: 0x33, a: 1 });
  assert.deepEqual(parseCssColor('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseCssColor('rgb(17 24 39 / 50%)'), { r: 17, g: 24, b: 39, a: 0.5 });
  assert.deepEqual(parseCssColor('hsl(0 0% 100%)'), { r: 255, g: 255, b: 255, a: 1 });

  const oklchDark = parseCssColor('oklch(0.18 0.02 250)');
  assert.ok(oklchDark && relativeLuminance(oklchDark.r, oklchDark.g, oklchDark.b) < 0.05);

  const oklchLight = parseCssColor('oklch(96% 0.01 120 / 0.8)');
  assert.ok(oklchLight && relativeLuminance(oklchLight.r, oklchLight.g, oklchLight.b) > 0.85);
  assert.ok(Math.abs((oklchLight?.a ?? 0) - 0.8) < 1e-6);

  assert.deepEqual(parseCssColor('color(srgb 0.447059 0.145098 0.109804)'), { r: 114, g: 37, b: 28, a: 1 });
  const srgb = parseCssColor('color(srgb 0.1 0.1 0.12 / 1)');
  assert.ok(srgb && relativeLuminance(srgb.r, srgb.g, srgb.b) < 0.02);

  const darkGrad = parseGradientColor('linear-gradient(180deg, #0b1220 0%, #111827 100%)');
  assert.ok(darkGrad && relativeLuminance(darkGrad.r, darkGrad.g, darkGrad.b) < 0.03);

  // WebKit CSS Color 4/5 functional serialization (e.g. color(srgb-linear ...)) falls back to the 1x1 2D canvas parser when doc is provided.
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const doc = dom.window.document;
  const origCreateElement = doc.createElement.bind(doc);
  doc.createElement = ((tag: string) => {
    if (tag.toLowerCase() === 'canvas') {
      let currentStyle = '#00000000';
      const fakeCtx = {
        get fillStyle() { return currentStyle; },
        set fillStyle(val: string) { currentStyle = val; },
        clearRect() {},
        fillRect() {},
        getImageData() {
          if (currentStyle === '#123456') return { data: new Uint8ClampedArray([0x12, 0x34, 0x56, 255]) };
          if (currentStyle === 'color(srgb-linear 0.9 0.8 0.2)') return { data: new Uint8ClampedArray([242, 230, 130, 255]) };
          return { data: new Uint8ClampedArray([0, 0, 0, 0]) };
        },
      };
      return { width: 1, height: 1, getContext: () => fakeCtx } as unknown as HTMLCanvasElement;
    }
    return origCreateElement(tag);
  }) as typeof doc.createElement;
  assert.equal(parseCssColor('color(srgb-linear 0.9 0.8 0.2)'), null, 'unhandled functional color without doc is not prematurely cached as null');
  assert.deepEqual(parseCssColor('color(srgb-linear 0.9 0.8 0.2)', doc), { r: 242, g: 230, b: 130, a: 1 });
});

test('compositeLayers alpha-blends translucent overlays top-down over the base surface', () => {
  // Opaque top layer wins outright.
  assert.deepEqual(
    compositeLayers([{ r: 17, g: 24, b: 39, a: 1 }], { r: 255, g: 255, b: 255 }),
    { r: 17, g: 24, b: 39 },
  );
  // 80% black scrim over white produces a dark backdrop (luminance < 0.05).
  const scrim = compositeLayers([{ r: 0, g: 0, b: 0, a: 0.8 }], { r: 255, g: 255, b: 255 });
  assert.ok(relativeLuminance(scrim.r, scrim.g, scrim.b) < 0.05);
  // 50% white over 100% black produces mid-grey (128, 128, 128).
  assert.deepEqual(
    compositeLayers([{ r: 255, g: 255, b: 255, a: 0.5 }, { r: 0, g: 0, b: 0, a: 1 }], { r: 255, g: 0, b: 0 }),
    { r: 128, g: 128, b: 128 },
  );
});

test('nextSurfaceLook enforces [0.42, 0.58] hysteresis without mid-tone flicker', () => {
  assert.equal(HYSTERESIS_DARK_BELOW, 0.42);
  assert.equal(HYSTERESIS_LIGHT_ABOVE, 0.58);

  let state: 'light' | 'dark' = 'light';
  // Mid-tone values inside [0.42, 0.58] never flip from light to dark.
  for (const lum of [0.57, 0.5, 0.42]) {
    state = nextSurfaceLook(state, lum);
    assert.equal(state, 'light');
  }
  // Dropping below 0.42 switches to dark.
  state = nextSurfaceLook(state, 0.41);
  assert.equal(state, 'dark');
  // Mid-tone values inside [0.42, 0.58] keep dark without flickering back.
  for (const lum of [0.43, 0.5, 0.58]) {
    state = nextSurfaceLook(state, lum);
    assert.equal(state, 'dark');
  }
  // Rising above 0.58 switches back to light.
  state = nextSurfaceLook(state, 0.59);
  assert.equal(state, 'light');
});

test('sampleBackdropLuminance skips .gallery-topbar chrome and composites underlying surfaces', () => {
  const dom = new JSDOM(
    `<!doctype html><html><body style="background-color: rgb(255, 255, 255);">
      <div class="gallery-topbar" style="background-color: rgb(255, 0, 0);">
        <div class="mobile-brand-logo"><img class="mobile-brand-logo-img" alt="Lolly"></div>
      </div>
      <div id="hero-card" style="background-color: rgb(11, 18, 32);"></div>
    </body></html>`,
  );
  const doc = dom.window.document;
  const topbar = doc.querySelector<HTMLElement>('.gallery-topbar')!;
  const logo = doc.querySelector<HTMLElement>('.mobile-brand-logo')!;
  const card = doc.querySelector<HTMLElement>('#hero-card')!;

  let activeHitElements: Element[] = [logo, topbar, card, doc.body, doc.documentElement];
  Object.defineProperty(doc, 'elementsFromPoint', {
    configurable: true,
    value: () => activeHitElements,
  });

  const rect = rectOf(16, 12, 120, 30);
  const darkLum = sampleBackdropLuminance(doc, rect, topbar, 'light');
  assert.ok(darkLum !== null && darkLum < 0.03, `expected dark card luminance, got ${darkLum}`);

  // Scroll past the dark card so only body remains beneath topbar.
  activeHitElements = [logo, topbar, doc.body, doc.documentElement];
  const lightLum = sampleBackdropLuminance(doc, rect, topbar, 'light');
  assert.ok(lightLum !== null && lightLum > 0.95, `expected white page luminance, got ${lightLum}`);

  // Zero-sized rect returns null cleanly.
  assert.equal(sampleBackdropLuminance(doc, rectOf(0, 0, 0, 30), topbar, 'light'), null);
});

test('sampleImageElementAtPoint caches 16x16 pixels, handles pointer-events:none card images and tolerates tainted images', () => {
  const dom = new JSDOM(
    `<!doctype html><html><body style="background-color: rgb(255, 255, 255);">
      <div class="gallery-topbar"></div>
      <div class="cat-tile"><img id="cover" style="pointer-events: none;" src="/dark-cover.png"></div>
    </body></html>`,
  );
  const doc = dom.window.document;
  const topbar = doc.querySelector<HTMLElement>('.gallery-topbar')!;
  const tile = doc.querySelector<HTMLElement>('.cat-tile')!;
  const img = doc.querySelector<HTMLImageElement>('#cover')!;

  tile.getBoundingClientRect = () => rectOf(0, 0, 300, 200);
  img.getBoundingClientRect = () => rectOf(0, 0, 300, 200);
  Object.defineProperty(img, 'complete', { configurable: true, value: true });
  Object.defineProperty(img, 'naturalWidth', { configurable: true, value: 300 });
  Object.defineProperty(img, 'naturalHeight', { configurable: true, value: 200 });

  let drawCalls = 0;
  let shouldTaint = false;
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = ((tagName: string, options?: ElementCreationOptions): HTMLElement => {
    const el = origCreate(tagName, options);
    if (tagName.toLowerCase() === 'canvas') {
      const fakeCtx = {
        clearRect() {},
        drawImage() { drawCalls += 1; },
        getImageData(_x: number, _y: number, w: number, h: number) {
          if (shouldTaint) throw new Error('SecurityError: tainted canvas');
          const buf = new Uint8ClampedArray(w * h * 4);
          for (let i = 0; i < buf.length; i += 4) {
            buf[i] = 12;
            buf[i + 1] = 16;
            buf[i + 2] = 24;
            buf[i + 3] = 255;
          }
          return { data: buf };
        },
      };
      Object.defineProperty(el, 'getContext', { configurable: true, value: () => fakeCtx });
    }
    return el;
  }) as typeof doc.createElement;

  // Notice `img` is NOT in elementsFromPoint because `.cat-crop-img` has pointer-events: none;
  // sampleBackdropLuminance still discovers it inside the hit `.cat-tile`.
  Object.defineProperty(doc, 'elementsFromPoint', {
    configurable: true,
    value: () => [topbar, tile, doc.body, doc.documentElement],
  });

  const lum = sampleBackdropLuminance(doc, rectOf(16, 12, 120, 30), topbar, 'light');
  assert.ok(lum !== null && lum < 0.02, `expected dark image pixel luminance, got ${lum}`);
  assert.equal(drawCalls, 1, '16x16 thumbnail is rasterised once and reused across all 5 sample points');

  // Tainted cross-origin image falls back gracefully without throwing.
  const taintedImg = doc.createElement('img');
  taintedImg.src = 'https://example.org/cross-origin.png';
  taintedImg.getBoundingClientRect = () => rectOf(0, 0, 100, 100);
  Object.defineProperty(taintedImg, 'complete', { configurable: true, value: true });
  Object.defineProperty(taintedImg, 'naturalWidth', { configurable: true, value: 100 });
  Object.defineProperty(taintedImg, 'naturalHeight', { configurable: true, value: 100 });
  shouldTaint = true;
  assert.equal(sampleImageElementAtPoint(taintedImg, 50, 50), null);
});

test('the wordmark in the top bar is never read as the picture behind the bar', () => {
  const dom = new JSDOM(
    `<!doctype html><html><body style="background-color: rgb(255, 255, 255);">
      <main id="page"><div class="gallery-topbar"><img id="mark" style="pointer-events: none;" src="/dark-mark.svg"></div></main>
    </body></html>`,
  );
  const doc = dom.window.document;
  const topbar = doc.querySelector<HTMLElement>('.gallery-topbar')!;
  const page = doc.querySelector<HTMLElement>('#page')!;
  const mark = doc.querySelector<HTMLImageElement>('#mark')!;
  page.getBoundingClientRect = () => rectOf(0, 0, 390, 700);
  mark.getBoundingClientRect = () => rectOf(16, 12, 120, 30);
  Object.defineProperty(mark, 'complete', { configurable: true, value: true });
  Object.defineProperty(mark, 'naturalWidth', { configurable: true, value: 120 });
  Object.defineProperty(mark, 'naturalHeight', { configurable: true, value: 30 });
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = ((tagName: string, options?: ElementCreationOptions): HTMLElement => {
    const el = origCreate(tagName, options);
    if (tagName.toLowerCase() === 'canvas') {
      const ctx = {
        clearRect() {}, drawImage() {},
        getImageData: (_x: number, _y: number, w: number, h: number) => {
          const data = new Uint8ClampedArray(w * h * 4);
          for (let i = 3; i < data.length; i += 4) data[i] = 255;
          return { data };
        },
      };
      Object.defineProperty(el, 'getContext', { configurable: true, value: () => ctx });
    }
    return el;
  }) as typeof doc.createElement;
  Object.defineProperty(doc, 'elementsFromPoint', { configurable: true, value: () => [topbar, page, doc.body, doc.documentElement] });
  const lum = sampleBackdropLuminance(doc, rectOf(16, 12, 120, 30), topbar, 'light');
  assert.ok(lum !== null && lum > 0.95, `the white page is behind the bar, got ${lum}`);
});

test('a long carousel that names its front card is read from that card', () => {
  const card = (cls: string): string => `<a class="card ${cls}" style="pointer-events: none;"><img src="/${cls || 'side'}.png"></a>`;
  const dom = new JSDOM(`<!doctype html><html><body style="background-color: rgb(0, 0, 0);">
    <div id="strip" data-backdrop-front>${card('').repeat(20)}${card('is-cur')}${card('').repeat(14)}</div></body></html>`);
  const doc = dom.window.document;
  const strip = doc.querySelector<HTMLElement>('#strip')!;
  strip.getBoundingClientRect = () => rectOf(0, 0, 390, 300);
  for (const img of doc.querySelectorAll('img')) {
    img.getBoundingClientRect = () => rectOf(0, 0, 390, 300);
    for (const [key, value] of Object.entries({ complete: true, naturalWidth: 390, naturalHeight: 300 })) {
      Object.defineProperty(img, key, { configurable: true, value });
    }
  }
  let drawn = '';
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = ((tagName: string, options?: ElementCreationOptions): HTMLElement => {
    const el = origCreate(tagName, options);
    if (tagName.toLowerCase() === 'canvas') {
      const ctx = {
        clearRect() {}, drawImage(img: HTMLImageElement) { drawn = img.src; },
        getImageData: (_x: number, _y: number, w: number, h: number) =>
          ({ data: new Uint8ClampedArray(w * h * 4).fill(drawn.includes('is-cur') ? 255 : 60) }),
      };
      Object.defineProperty(el, 'getContext', { configurable: true, value: () => ctx });
    }
    return el;
  }) as typeof doc.createElement;
  Object.defineProperty(doc, 'elementsFromPoint', { configurable: true, value: () => [strip, doc.body, doc.documentElement] });
  const read = (): number | null => sampleBackdropLuminance(doc, rectOf(20, 200, 60, 40), null, 'dark');
  const front = read();
  assert.ok(front !== null && front > 0.95, `the white front card is behind the tab, got ${front}`);
  strip.removeAttribute('data-backdrop-front');
  const unnamed = read();
  assert.ok(unnamed !== null && unnamed < 0.05, 'without the name a long strip is skipped, as before');
});

test('colorsClashInHueAndLightness and nextMonoLogoChoice pick the legible mono mark on green-on-green', () => {
  const suseJungle = { r: 48, g: 186, b: 120 }; // #30ba78
  const similarEmerald = { r: 38, g: 168, b: 108 }; // #26a86c
  const susePine = { r: 12, g: 50, b: 44 }; // #0c322c
  const susePersimmon = { r: 254, g: 124, b: 63 }; // #fe7c3f
  const white = { r: 255, g: 255, b: 255 };
  const midGrey = { r: 160, g: 160, b: 160 };

  assert.equal(colorsClashInHueAndLightness(suseJungle, suseJungle), true);
  assert.equal(colorsClashInHueAndLightness(suseJungle, similarEmerald), true);
  assert.equal(colorsClashInHueAndLightness(suseJungle, susePine), false, 'dark pine keeps high lightness contrast');
  assert.equal(colorsClashInHueAndLightness(suseJungle, susePersimmon), false, 'persimmon has a contrasting hue');
  assert.equal(colorsClashInHueAndLightness(suseJungle, white), false, 'neutral white has no hue clash');
  assert.equal(colorsClashInHueAndLightness(suseJungle, midGrey), false, 'neutral grey at similar lightness has no hue clash');

  // Over #30ba78 (luminance ~0.37), dark-ink mono ('light' surface polarity) has ~8.4:1 contrast vs ~2.5:1 for white.
  const jungleLum = relativeLuminance(suseJungle.r, suseJungle.g, suseJungle.b);
  assert.equal(
    nextMonoLogoChoice({
      currentMono: null,
      samples: [suseJungle, suseJungle, suseJungle, suseJungle, suseJungle],
      luminance: jungleLum,
      markColors: [suseJungle],
      hasLightMono: true,
      hasDarkMono: true,
    }),
    'light',
  );

  // Over a deeper forest green (#0f7245, luminance ~0.13) matched to a dark-green emblem, white mono wins contrast.
  const forestMark = { r: 20, g: 122, b: 75 };
  const forestBg = { r: 15, g: 114, b: 69 };
  assert.equal(
    nextMonoLogoChoice({
      currentMono: null,
      samples: [forestBg, forestBg, forestBg, forestBg, forestBg],
      luminance: relativeLuminance(forestBg.r, forestBg.g, forestBg.b),
      markColors: [forestMark],
      hasLightMono: true,
      hasDarkMono: true,
    }),
    'dark',
  );

  // Boundary scroll: two clashing samples behind the emblem engage mono, one keeps mono via hysteresis, zero restores colour.
  let active = nextMonoLogoChoice({
    currentMono: null,
    samples: [suseJungle, suseJungle, white, white, white],
    luminance: 0.72,
    markColors: [suseJungle],
    hasLightMono: true,
    hasDarkMono: true,
  });
  assert.equal(active, 'light');

  active = nextMonoLogoChoice({
    currentMono: active,
    samples: [suseJungle, white, white, white, white],
    luminance: 0.85,
    markColors: [suseJungle],
    hasLightMono: true,
    hasDarkMono: true,
  });
  assert.equal(active, 'light');

  active = nextMonoLogoChoice({
    currentMono: active,
    samples: [susePine, susePine, susePine, susePine, susePine],
    luminance: relativeLuminance(susePine.r, susePine.g, susePine.b),
    markColors: [suseJungle],
    hasLightMono: true,
    hasDarkMono: true,
  });
  assert.equal(active, null);
});

test('Firefox viewBox-only SVG images (naturalWidth 0) and background-image over background-color sample accurately', () => {
  const dom = new JSDOM(`<!doctype html><html><body style="background:#0c322c">
    <div class="gallery-topbar"></div>
    <div class="cat-tile"><img id="svg-cover" src="/catalog/previews/covers/card.svg" /></div>
    <div id="grad-card" style="background-color:#0c322c; background-image:linear-gradient(#ffffff, #f8fafc)"></div>
  </body></html>`);
  const doc = dom.window.document;
  const topbar = doc.querySelector<HTMLElement>('.gallery-topbar')!;
  const tile = doc.querySelector<HTMLElement>('.cat-tile')!;
  const svgImg = doc.querySelector<HTMLImageElement>('#svg-cover')!;
  const gradCard = doc.querySelector<HTMLElement>('#grad-card')!;

  tile.getBoundingClientRect = () => rectOf(0, 0, 240, 160);
  svgImg.getBoundingClientRect = () => rectOf(0, 0, 240, 160);
  gradCard.getBoundingClientRect = () => rectOf(0, 0, 240, 160);
  Object.defineProperty(svgImg, 'complete', { configurable: true, value: true });
  Object.defineProperty(svgImg, 'naturalWidth', { configurable: true, value: 0 });
  Object.defineProperty(svgImg, 'naturalHeight', { configurable: true, value: 0 });

  const origCreate = doc.createElement.bind(doc);
  doc.createElement = ((tagName: string, options?: ElementCreationOptions): HTMLElement => {
    const el = origCreate(tagName, options);
    if (tagName.toLowerCase() === 'canvas') {
      const fakeCtx = {
        clearRect() {},
        drawImage() {},
        getImageData(_x: number, _y: number, w: number, h: number) {
          const buf = new Uint8ClampedArray(w * h * 4);
          for (let i = 0; i < buf.length; i += 4) {
            buf[i] = 250;
            buf[i + 1] = 252;
            buf[i + 2] = 251;
            buf[i + 3] = 255;
          }
          return { data: buf };
        },
      };
      Object.defineProperty(el, 'getContext', { configurable: true, value: () => fakeCtx });
    }
    return el;
  }) as typeof doc.createElement;

  Object.defineProperty(doc, 'elementsFromPoint', {
    configurable: true,
    value: () => [topbar, tile, doc.body, doc.documentElement],
  });
  const svgLum = sampleBackdropLuminance(doc, rectOf(12, 10, 100, 30), topbar, 'dark');
  assert.ok(svgLum !== null && svgLum > 0.9, `expected bright SVG luminance in Firefox naturalWidth=0 mode, got ${svgLum}`);

  Object.defineProperty(doc, 'elementsFromPoint', {
    configurable: true,
    value: () => [topbar, gradCard, doc.body, doc.documentElement],
  });
  const gradLum = sampleBackdropLuminance(doc, rectOf(12, 10, 100, 30), topbar, 'dark');
  assert.ok(gradLum !== null && gradLum > 0.9, `expected background-image gradient to paint over background-color, got ${gradLum}`);
});
