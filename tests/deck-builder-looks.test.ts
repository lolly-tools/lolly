// SPDX-License-Identifier: MPL-2.0
/**
 * Deck's looks: the slides of one look are drawn as a set. These tests read the
 * rendered page, not the hook's internals, and hold what makes a look usable with any
 * design system: words sit on the page and stay clear of the bottom row, every word
 * reads on what is behind it, and the fields of colour of one slide carry on from
 * where the slide before left them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const tool: any = await loadTool('deck-builder', (path: string) => readFile(new URL('../community/' + path, import.meta.url), 'utf8'));

const LOOKS = ['fields', 'editorial', 'blocks', 'spotlight'];
const SIZES = ['wide', 'classic', 'square', 'story'];
const pic = { id: 'x', url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' };
const DECK = [
  { layout: 'title', content: '# A better way to plan\n\nA proposal' },
  { layout: 'section', content: '# One plan\n\nFor everyone' },
  { layout: 'mainpoint', content: '# Say yes\n\nBy March' },
  { layout: 'quote', content: '> It works\n\nA planner' },
  { layout: 'bignum', content: '# 82%\n\ncame back' },
  { layout: 'full', content: '# In shops\n\nEverywhere', media1: pic },
  { layout: 'hero', content: '# One site\n\nSix weeks', media1: pic },
  { layout: 'split', content: '# Before\n\nAnd after', text1: '## Today', media2: pic },
  { layout: 'stack', content: '# Two ways', media1: pic, text2: '## Small' },
  { layout: 'golden', content: '# Mostly picture', media1: pic, media2: pic },
  { layout: 'cols3', content: '# Three', text1: 'One', text2: 'Two', text3: 'Three' },
  { layout: 'grid4', content: '# Four', text1: 'One', text2: 'Two', text3: 'Three', text4: 'Four' },
  { layout: 'auto', content: '# In the way\n\n- **One.** First\n- **Two.** Second\n- **Three.** Third' },
];

/** Three palettes that pull the rules in different directions: dark lead, bright lead, almost no colour. */
const PALETTES: Record<string, Record<string, string>> = {
  deep: { primary: '#0c322c', secondary: '#30ba78', surface: '#ffffff', text: '#0b1418', 'on-primary': '#ffffff' },
  bright: { primary: '#ffd400', secondary: '#ff5aa5', surface: '#fffdf5', text: '#1a1a1a', 'on-primary': '#1a1a1a' },
  grey: { primary: '#444444', secondary: '#8a8a8a', surface: '#f7f7f7', text: '#111111', 'on-primary': '#ffffff' },
};
const hostFor = (palette: string) => {
  const colors = Object.entries(PALETTES[palette]!).map(([k, value]) => ({ path: 'color.semantic.' + k, value }));
  return baseHost({ tokens: { colors: async () => colors, resolve: async () => undefined, get: async () => undefined, list: async () => [] } } as never);
};

type Box = { x: number; y: number; w: number; h: number };
const num = (style: string, prop: string) => Number(new RegExp('(?:^|;)' + prop + ':([-\\d.]+)%').exec(style)?.[1]);
const boxOf = (el: Element): Box => { const s = el.getAttribute('style')!; return { x: num(s, 'left'), y: num(s, 'top'), w: num(s, 'width'), h: num(s, 'height') }; };
const prop = (el: Element, name: string) => new RegExp('(?:^|;)' + name + ':([^;]+)').exec(el.getAttribute('style') ?? '')?.[1]?.trim() ?? '';
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const contrast = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p); return (hi! + 0.05) / (lo! + 0.05); };

async function draw(values: Record<string, unknown>, palette = 'deep') {
  const rt = await createRuntime(tool, hostFor(palette), { deck: DECK, brandLogo: false, pageNumbers: true, ...values } as never);
  const html = rt.getHydrated() as string;
  rt.destroy();
  const doc = new JSDOM(html).window.document;
  return { html, slides: [...doc.querySelectorAll('.sl-slide')] };
}

test('a deck without a look is drawn as before', async () => {
  const { slides, html } = await draw({});
  assert.equal(slides.length, DECK.length);
  assert.equal(html.includes('sl-look'), false);
  assert.equal(html.includes('slides--'), false);
});

for (const look of LOOKS) {
  test(look + ': every slide kind fits its page in every shape', async () => {
    for (const size of SIZES) {
      const { slides, html } = await draw({ look, size });
      assert.ok(!/NaN|undefined/.test(html), look + ' ' + size);
      const counts = new Set(slides.map((s) => s.querySelectorAll('.sl-field').length));
      assert.equal(counts.size, 1, 'one number of fields across the set, so each can travel');
      slides.forEach((s, i) => {
        const at = look + ' ' + size + ' ' + DECK[i]!.layout;
        assert.ok(s.querySelector('.sl-words'), at + ' has words');
        const low = [...s.querySelectorAll('.sl-low')].map(boxOf);
        for (const el of s.querySelectorAll('.sl-words')) {
          const b = boxOf(el);
          assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 100.01 && b.y + b.h <= 100.01, at + ' keeps words on the page');
          assert.ok(b.w > 10 && b.h > 3, at + ' gives words room: ' + b.w + ' x ' + b.h);
          for (const f of low) {
            const clear = b.x + b.w <= f.x + 0.01 || f.x + f.w <= b.x + 0.01 || b.y + b.h <= f.y + 0.01 || f.y + f.h <= b.y + 0.01;
            assert.ok(clear, at + ' keeps words clear of the slide number');
          }
        }
      });
    }
  });

  test(look + ': words read on what is behind them in every design system and theme', async () => {
    for (const palette of Object.keys(PALETTES)) for (const theme of ['auto', 'light', 'dark', 'primary', 'accent']) {
      const { slides } = await draw({ look, theme }, palette);
      slides.forEach((s, i) => {
        const fields = [...s.querySelectorAll('.sl-field')].filter((f) => !prop(f, 'opacity')).map((f) => ({ ...boxOf(f), c: prop(f, 'background-color'), round: prop(f, 'border-radius') === '50%' }));
        const ground = prop(s, 'background') || prop(s, 'background-color') || prop(s, '--bg');
        for (const el of s.querySelectorAll('.sl-words, .sl-low')) {
          const b = boxOf(el);
          const color = prop(el, 'color');
          // The four corners and the middle, a little inside the box.
          for (const [fx, fy] of [[0.5, 0.5], [0.04, 0.1], [0.96, 0.1], [0.04, 0.9], [0.96, 0.9]] as const) {
            const x = b.x + b.w * fx, y = b.y + b.h * fy;
            const top = fields.filter((f) => (f.round ? ((x - f.x - f.w / 2) / (f.w / 2)) ** 2 + ((y - f.y - f.h / 2) / (f.h / 2)) ** 2 <= 1 : x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h)).pop();
            const back = top?.c ?? ground;
            assert.ok(contrast(color, back) >= 4.45, [look, palette, theme, DECK[i]!.layout, el.className, color, 'on', back, contrast(color, back).toFixed(2)].join(' '));
          }
        }
      });
    }
  });
}

test('with the look, each field starts where the slide before left it and the loop closes', async () => {
  const { slides, html } = await draw({ look: 'blocks', transition: 'match', loop: 'infinite' });
  const place = (s: Element, i: number) => { const f = s.querySelectorAll('.sl-field')[i]!; return ['left', 'top', 'width', 'height'].map((p) => prop(f, p)).join(' '); };
  const startOf = (k: number, i: number) => { const css = new RegExp('@keyframes slF' + k + '_' + i + '\\{0%\\{([^}]*)\\}').exec(html)![1]!; return ['left', 'top', 'width', 'height'].map((p) => new RegExp('(?:^|;)' + p + ':([^;]+)').exec(css)![1]).join(' '); };
  slides.forEach((s, k) => {
    const before = slides[(k + slides.length - 1) % slides.length]!;
    for (let i = 0; i < s.querySelectorAll('.sl-field').length; i++) assert.equal(startOf(k, i), place(before, i), 'slide ' + k + ' field ' + i);
  });
});

test('PowerPoint is told how each slide arrives and in what order its words come on', async () => {
  const { slides } = await draw({ look: 'fields', transition: 'match' });
  assert.equal(slides[1]!.getAttribute('data-frame-transition'), 'match');
  assert.deepEqual([...slides[1]!.querySelectorAll('.sl-field')].map((f) => f.getAttribute('data-pptx-name')), ['!!field-0', '!!field-1', '!!field-2'].slice(0, slides[1]!.querySelectorAll('.sl-field').length));
  const steps = [...slides[0]!.querySelectorAll('.sl-words')].map((w) => JSON.parse(w.getAttribute('data-pptx-anim')!));
  assert.ok(steps.length >= 1 && steps.every((s, i) => i === 0 || s.delayMs > steps[i - 1].delayMs));
  const still = await draw({ look: 'fields', transition: 'none' });
  assert.equal(still.slides[1]!.hasAttribute('data-frame-transition'), false);
  assert.equal(still.slides[0]!.querySelector('.sl-words')!.hasAttribute('data-pptx-anim'), false);
});

test('a quote gets its marks only when the author wrote none', async () => {
  const deck = [{ layout: 'quote', content: '> It works\n\nA planner' }, { layout: 'quote', content: '«Ça marche»\n\nUne équipe' }];
  const { slides } = await draw({ look: 'editorial', deck });
  assert.match(slides[0]!.textContent!, /\u201cIt works\u201d/);
  assert.match(slides[1]!.textContent!, /«Ça marche»/);
  assert.doesNotMatch(slides[1]!.textContent!, /\u201c/);
});

test('every moving format plays the deck, and a long deck is cut to the frames that format can hold', async () => {
  const source = await readFile(new URL('../community/deck-builder/hooks.js', import.meta.url), 'utf8');
  const formats = (tool.manifest.render.formats as string[]).filter((f) => !['pptx', 'pdf'].includes(f));
  assert.deepEqual(formats, ['mp4', 'webm', 'gif', 'webp-anim']);
  const host = hostFor('deep');
  const hooks = new Function('host', `${source}\nreturn { onInit, beforeExport, afterExport };`)(host);
  for (const [slides, lengths] of [[2, { mp4: 6.5, webm: 6.5, gif: 6.5, 'webp-anim': 6.5 }], [30, { mp4: 24, webm: 24, gif: 39, 'webp-anim': 39 }]] as Array<[number, Record<string, number>]>) {
    const deck = Array.from({ length: slides }, () => ({ layout: 'title', content: '# A' }));
    const rt = await createRuntime(tool, host, { deck, brandLogo: false, transition: 'fade', transitionSpeed: 0.5, slideDuration: 3 } as never);
    await hooks.onInit({ model: rt.getModel() });
    rt.destroy();
    for (const format of formats) {
      const node = new JSDOM('<div id="n"><div class="slides sl-frozen"></div></div>').window.document.getElementById('n')!, root = node.firstElementChild!;
      const ctx = { node, format, opts: {} as { duration?: number } };
      hooks.beforeExport(ctx);
      assert.ok(root.classList.contains('sl-anim') && !root.classList.contains('sl-frozen'), `${format} plays`);
      assert.equal(ctx.opts.duration, lengths[format], `${format}, ${slides} slides`);
      hooks.afterExport(ctx);
      assert.ok(root.classList.contains('sl-frozen'), `${format} gives the preview back`);
    }
  }
});
