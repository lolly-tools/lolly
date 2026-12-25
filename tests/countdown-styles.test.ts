// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = resolve(import.meta.dirname, '..');
const fetchTool = (path: string) => readFile(resolve(ROOT, 'community', path), 'utf8');

const loadTokens = async (file: string) => JSON.parse(await readFile(resolve(ROOT, file), 'utf8'));
const startDoc = await loadTokens('brands/lolly-start/catalog/assets/lolly/tokens/brand.json');
const demoDoc = await loadTokens('brands/lolly-demo/catalog/assets/lolly/tokens/demo.json');

const LOOKS = ['classic', 'signal', 'orbit', 'sanctuary', 'split-flap', 'ring', 'brutal'] as const;
const ASPECTS = [
  ['screen-16x9', 1600, 900],
  ['square-1x1', 1080, 1080],
  ['vertical-9x16', 1080, 1920],
  ['banner-wide', 1600, 480],
] as const;
const MOTIONS = ['steady', 'tick', 'pulse', 'cascade'] as const;

function makeHost(doc: Record<string, unknown>) {
  return baseHost({
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async (opts = {}) => createTokenSet(doc, opts),
      resolve: async (path: string, opts = {}) => createTokenSet(doc, opts).resolve(path),
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

function mountClip(html: string) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  const { window } = dom;
  window.matchMedia = () => ({ matches: true }) as MediaQueryList;
  window.requestAnimationFrame = () => 1;
  window.eval(window.document.querySelector('script')!.textContent!);
  const clock = window.document.querySelector('.ct-clock') as unknown as {
    __lollyFrameRender(t: number, seconds: number): void;
  };
  return { dom, clock };
}

test('countdown-timer manifest exposes 7 grouped looks, 4 aspects, 4 motions, subheading, sections, and preserved defaults', async () => {
  const tool = await loadTool('countdown-timer', fetchTool);
  assert.equal(tool.manifest.version, '1.2.0');

  const byId = new Map(tool.manifest.inputs.map((i) => [i.id, i]));
  assert.equal(byId.get('timerMode')?.default, 'live');
  assert.equal(byId.get('eventLook')?.default, 'classic');
  assert.equal(byId.get('eventLook')?.display, 'picker');
  assert.equal(byId.get('aspect')?.default, 'screen-16x9');
  assert.equal(byId.get('motionStyle')?.default, 'steady');
  assert.equal(byId.get('subheading')?.default, '');

  const lookOpts = byId.get('eventLook')?.options ?? [];
  assert.deepEqual(lookOpts.map((o) => o.value), [...LOOKS]);
  assert.deepEqual([...new Set(lookOpts.map((o) => o.group))], ['Everyday', 'Editorial & Luxury', 'Stage & Transit']);
  for (const opt of lookOpts) {
    assert.ok(opt.glyph && /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\-]+$/.test(opt.glyph), `valid glyph for ${opt.value}`);
  }

  const aspectOpts = byId.get('aspect')?.options ?? [];
  assert.deepEqual(
    aspectOpts.map((o) => [o.value, o.width, o.height, o.unit]),
    ASPECTS.map(([v, w, h]) => [v, w, h, 'px']),
  );

  const motionOpts = byId.get('motionStyle')?.options ?? [];
  assert.deepEqual(motionOpts.map((o) => o.value), [...MOTIONS]);

  assert.deepEqual(tool.manifest.render.denseSections, ['Style', 'Copy & size']);
  assert.deepEqual(tool.manifest.render.sectionIcons, { Timer: 'timer', Style: 'palette', 'Copy & size': 'resize' });
  assert.ok((tool.manifest.examples?.length ?? 0) >= 5, 'curated examples present');
});

for (const [brand, doc] of [['lolly-start', startDoc], ['lolly-demo', demoDoc]] as const) {
  test(`countdown-timer renders all 7 looks in clip mode on ${brand} with accurate frame clock and no controls`, async () => {
    const tool = await loadTool('countdown-timer', fetchTool);
    const rt = await createRuntime(tool, makeHost(doc), {
      timerMode: 'clip',
      eventName: 'Opening Keynote',
      subheading: 'Main Stage',
    });
    try {
      for (const look of LOOKS) {
        await rt.setInput('eventLook', look);
        const html = rt.getHydrated() as string;
        assert.ok(!html.includes('{color.semantic.'), `${brand}/${look} leaks no unresolved token`);
        const { dom, clock } = mountClip(html);
        try {
          const { document } = dom.window;
          const root = document.querySelector('.ct-root')!;
          assert.equal(root.getAttribute('data-look'), look);
          assert.equal(document.querySelector('button,input'), null, `${brand}/${look} has no operator controls in clip mode`);
          assert.equal(document.querySelector('.ct-event')?.textContent, 'Opening Keynote');
          assert.equal(document.querySelector('.ct-subtitle')?.textContent, 'Main Stage');

          clock.__lollyFrameRender(0, 90);
          assert.equal(document.querySelector('.ct-time')?.textContent, '1:30', `${look} at t=0`);
          clock.__lollyFrameRender(0.5, 90);
          assert.equal(document.querySelector('.ct-time')?.textContent, '0:45', `${look} at t=0.5`);
          clock.__lollyFrameRender(1, 90);
          assert.equal(document.querySelector('.ct-time')?.textContent, '0:00', `${look} at t=1`);

          if (look === 'sanctuary') {
            assert.ok(document.querySelector('.ct-sanctuary-frame'), 'sanctuary renders hairline frame');
            assert.equal(document.querySelectorAll('.ct-sanctuary-divider').length, 2, 'sanctuary renders whisper dividers');
          } else if (look === 'split-flap') {
            assert.equal(document.querySelectorAll('.ct-flap-card').length, 3, 'split-flap renders digit cards for 0:00');
            assert.equal(document.querySelectorAll('.ct-flap-sep').length, 1, 'split-flap renders colon separator');
          } else if (look === 'ring') {
            assert.equal(document.querySelectorAll('#ct-ring-ticks line').length, 60, 'ring renders 60 dial tick marks');
            assert.equal(document.querySelectorAll('#ct-ring-ticks line.ct-tick-major').length, 12, 'ring renders 12 major ticks');
          } else if (look === 'brutal') {
            assert.ok(document.querySelector('.ct-brutal-bar'), 'brutal renders top bar');
            assert.ok(document.querySelector('.ct-brutal-meter div'), 'brutal renders bottom progress block');
          }
        } finally {
          dom.window.close();
        }
      }
    } finally {
      rt.destroy();
    }
  });
}

test('countdown-timer applies aspect and motion attributes and guards motion behind prefers-reduced-motion', async () => {
  const tool = await loadTool('countdown-timer', fetchTool);
  const rt = await createRuntime(tool, makeHost(demoDoc), { timerMode: 'clip' });
  try {
    for (const [aspect] of ASPECTS) {
      await rt.setInput('aspect', aspect);
      const html = rt.getHydrated() as string;
      assert.match(html, new RegExp(`data-aspect="${aspect}"`));
    }
    for (const motion of MOTIONS) {
      await rt.setInput('motionStyle', motion);
      const html = rt.getHydrated() as string;
      assert.match(html, new RegExp(`data-motion="${motion}"`));
    }
    const html = rt.getHydrated() as string;
    assert.match(html, /@media \(prefers-reduced-motion: no-preference\)/);
    assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(html, /data-a11y-motion="reduce"/);
  } finally {
    rt.destroy();
  }
});
