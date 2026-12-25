// SPDX-License-Identifier: MPL-2.0
/**
 * Pricing Table v1.4.0 styles & layouts test.
 *
 * Loads the real tool from community/pricing-table and drives it across both
 * lolly-start and lolly-demo design-system token documents.
 *
 * Run with: node --test tests/pricing-table-styles.test.ts
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { hasIcon } from '../shells/web/src/lib/icons.ts';
import { baseHost } from './helpers/host.ts';

const GLYPH_PATTERN = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.-]+$/;
const GLYPH_MAX_LENGTH = 900;

const COMMUNITY = new URL('../community/', import.meta.url);
const readCommunity = (path: string) => readFile(new URL(path, COMMUNITY), 'utf8');
const startDoc = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
const demoDoc = JSON.parse(await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'));

const tool = await loadTool('pricing-table', readCommunity);
const colorApi = makeColorApi();

function hostFor(doc: unknown) {
  const set = createTokenSet(doc, { selection: { '': 'light' } } as never);
  return baseHost({
    color: colorApi,
    tokens: {
      get: async () => set,
      resolve: async (ref: string) => set.resolve(ref),
      colors: async () => [],
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

test('pricing-table manifest: version 1.4.0, defaults, pickers, icons, and denseSections', () => {
  const m = tool.manifest as any;
  assert.equal(m.version, '1.4.0');

  const byId = new Map<string, any>(m.inputs.map((i: any) => [i.id, i]));
  assert.equal(byId.get('layout')?.default, 'cards');
  assert.equal(byId.get('layout')?.display, 'picker');
  assert.deepEqual(
    byId.get('layout')?.options.map((o: any) => o.value),
    ['cards', 'grid', 'matrix', 'spotlight'],
  );

  assert.equal(byId.get('visualStyle')?.default, 'classic');
  assert.equal(byId.get('visualStyle')?.display, 'picker');
  assert.deepEqual(
    byId.get('visualStyle')?.options.map((o: any) => o.value),
    ['classic', 'sanctuary', 'editorial', 'contrast'],
  );

  assert.equal(byId.get('billingNote')?.default, '');
  assert.equal(byId.get('billingNote')?.section, 'Text');

  for (const pickerId of ['layout', 'visualStyle']) {
    for (const opt of byId.get(pickerId).options) {
      assert.equal(typeof opt.glyph, 'string', `${pickerId}.${opt.value} needs a glyph`);
      assert.ok(opt.glyph.length > 0 && opt.glyph.length <= GLYPH_MAX_LENGTH);
      assert.match(opt.glyph, GLYPH_PATTERN, `${pickerId}.${opt.value} glyph violates schema pattern`);
    }
  }

  for (const [sec, iconName] of Object.entries(m.render.sectionIcons ?? {})) {
    assert.ok(hasIcon(String(iconName)), `sectionIcons["${sec}"] = "${iconName}" is not in shell icon registry`);
  }
  assert.deepEqual(m.render.denseSections, ['Highlight', 'Look', 'Treatment']);
});

test('pricing-table layouts and visual styles render cleanly on lolly-start and lolly-demo', async () => {
  const layouts = ['cards', 'grid', 'matrix', 'spotlight'];
  const styles = ['classic', 'sanctuary', 'editorial', 'contrast'];

  for (const [brandName, doc] of [['lolly-start', startDoc], ['lolly-demo', demoDoc]] as const) {
    const host = hostFor(doc);
    for (const layout of layouts) {
      for (const visualStyle of styles) {
        const rt = await createRuntime(tool, host, {
          layout,
          visualStyle,
          billingNote: 'Billed annually. Save 20%.',
        });
        try {
          assert.deepEqual(rt.hookErrors, [], `${brandName}/${layout}/${visualStyle} hook errors`);
          const html = rt.getHydrated() as string;
          assert.ok(html.includes(`pt-${layout}`), `missing layout class pt-${layout}`);
          assert.ok(html.includes(`pt-vs-${visualStyle}`), `missing style class pt-vs-${visualStyle}`);
          assert.ok(html.includes(`data-visual-style="${visualStyle}"`));
          assert.match(html, /<p class="pt-billing">Billed annually\. Save 20%\.<\/p>/);
          assert.ok(!html.includes('{color.'), `${brandName} leaked an unresolved token alias`);

          const ink = rt.getHydratedString('{{surfaceInk}}') as string;
          const paper = rt.getHydratedString('{{surfacePaper}}') as string;
          const contrast = colorApi.contrast(ink, paper);
          assert.ok(contrast >= 4.5, `${brandName}/${layout}/${visualStyle} body contrast ${contrast.toFixed(2)}`);

          if (layout === 'spotlight') {
            const cols = rt.getHydratedString('{{gridCols}}') as string;
            assert.match(cols, /1\.48fr/, 'spotlight must widen the highlighted column');
          }
          if (layout === 'matrix') {
            assert.ok(html.includes('data-row-alt'), 'matrix should emit alternating row markers');
          }
        } finally {
          rt.destroy();
        }
      }
    }
  }
});

test('pricing-table omits billingNote paragraph when empty and keeps classic default', async () => {
  const rt = await createRuntime(tool, hostFor(startDoc), {});
  try {
    const html = rt.getHydrated() as string;
    assert.ok(html.includes('pt-cards'));
    assert.ok(html.includes('pt-vs-classic'));
    assert.ok(!html.includes('class="pt-billing"'));
  } finally {
    rt.destroy();
  }
});

test('pricing-table examples cover matrix, spotlight, sanctuary, and contrast', async () => {
  const examples = (tool.manifest as any).examples as Array<{ label: string; values: Record<string, unknown> }>;
  const layouts = new Set(examples.map((e) => e.values.layout).filter(Boolean));
  const styles = new Set(examples.map((e) => e.values.visualStyle).filter(Boolean));
  assert.ok(layouts.has('matrix'), 'examples must demonstrate matrix');
  assert.ok(layouts.has('spotlight'), 'examples must demonstrate spotlight');
  assert.ok(styles.has('sanctuary'), 'examples must demonstrate sanctuary');
  assert.ok(styles.has('contrast'), 'examples must demonstrate contrast');
  assert.ok(styles.has('editorial'), 'examples must demonstrate editorial');

  for (const [brandName, doc] of [['lolly-start', startDoc], ['lolly-demo', demoDoc]] as const) {
    const host = hostFor(doc);
    for (const ex of examples) {
      const rt = await createRuntime(tool, host, ex.values as never);
      try {
        assert.deepEqual(rt.hookErrors, [], `${brandName} example "${ex.label}"`);
        const html = rt.getHydrated() as string;
        assert.ok(!html.includes('{color.'), `${brandName} example "${ex.label}" leaked token alias`);
      } finally {
        rt.destroy();
      }
    }
  }
});
