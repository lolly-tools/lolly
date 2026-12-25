// SPDX-License-Identifier: MPL-2.0
/**
 * Prompt Card v1.2.0 styles, typography, and progressive disclosure test.
 *
 * Loads the real tool from community/prompt-card and drives it across both
 * lolly-start and lolly-demo design-system token documents.
 *
 * Run with: node --test tests/prompt-card-styles.test.ts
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

const tool = await loadTool('prompt-card', readCommunity);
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

test('prompt-card manifest: version 1.2.0, defaults, picker glyphs, sections, and icons', () => {
  const m = tool.manifest as any;
  assert.equal(m.version, '1.2.0');

  const byId = new Map<string, any>(m.inputs.map((i: any) => [i.id, i]));
  assert.equal(byId.get('cardStyle')?.default, 'clean');
  assert.equal(byId.get('cardStyle')?.display, 'picker');
  assert.deepEqual(
    byId.get('cardStyle')?.options.map((o: any) => o.value),
    ['clean', 'paper', 'terminal', 'editorial', 'high-contrast'],
  );

  for (const opt of byId.get('cardStyle').options) {
    assert.equal(typeof opt.glyph, 'string', `cardStyle.${opt.value} needs a glyph`);
    assert.ok(opt.glyph.length > 0 && opt.glyph.length <= GLYPH_MAX_LENGTH);
    assert.match(opt.glyph, GLYPH_PATTERN, `cardStyle.${opt.value} glyph violates schema pattern`);
  }

  assert.equal(byId.get('fontFamily')?.display, 'segmented');
  assert.equal(byId.get('fontFamily')?.default, 'mono');
  assert.deepEqual(
    byId.get('fontFamily')?.options.map((o: any) => o.value),
    ['mono', 'sans'],
  );
  assert.equal(byId.get('cardTitle')?.default, '');

  // Progressive disclosure: essentials unsectioned at top, detailed inputs sectioned.
  assert.equal(byId.get('text')?.section, undefined);
  assert.equal(byId.get('cardStyle')?.section, undefined);
  assert.equal(byId.get('columns')?.section, undefined);
  assert.equal(byId.get('fontFamily')?.section, 'Typography');
  assert.equal(byId.get('keepLines')?.section, 'Typography');
  assert.equal(byId.get('lineHeight')?.section, 'Typography');
  assert.equal(byId.get('paraGap')?.section, 'Typography');
  assert.equal(byId.get('cardTitle')?.section, 'Frame');
  assert.equal(byId.get('padding')?.section, 'Frame');

  for (const [sec, iconName] of Object.entries(m.render.sectionIcons ?? {})) {
    assert.ok(hasIcon(String(iconName)), `sectionIcons["${sec}"] = "${iconName}" is not in shell icon registry`);
  }
  assert.deepEqual(m.render.denseSections, ['Typography', 'Frame']);
});

test('prompt-card renders all five styles and both font families across lolly-start and lolly-demo', async () => {
  const styles = ['clean', 'paper', 'terminal', 'editorial', 'high-contrast'];
  const fonts = ['mono', 'sans'];

  for (const [brandName, doc] of [['lolly-start', startDoc], ['lolly-demo', demoDoc]] as const) {
    const host = hostFor(doc);
    for (const cardStyle of styles) {
      for (const fontFamily of fonts) {
        const rt = await createRuntime(tool, host, {
          cardStyle,
          fontFamily,
          cardTitle: 'System Prompt',
          columns: '2',
        });
        try {
          assert.deepEqual(rt.hookErrors, [], `${brandName}/${cardStyle}/${fontFamily} hook errors`);
          const html = rt.getHydrated() as string;
          assert.ok(html.includes(`p2i-${cardStyle}`), `missing class p2i-${cardStyle}`);
          assert.ok(html.includes(`data-card-style="${cardStyle}"`));
          assert.ok(html.includes(`data-font="${fontFamily}"`));
          assert.match(html, /<span class="p2i-title">System Prompt<\/span>/);
          assert.ok(html.includes('class="p2i-frame"'));
          assert.equal(html.includes('p2i-dots'), cardStyle === 'terminal');

          const bg = rt.getHydratedString('{{bgColor}}') as string;
          const fg = rt.getHydratedString('{{fgColor}}') as string;
          assert.match(bg, /^#[0-9a-f]{6}$/);
          assert.match(fg, /^#[0-9a-f]{6}$/);
          const ratio = colorApi.contrast(fg, bg);
          assert.ok(ratio >= 7, `${brandName}/${cardStyle} contrast ${ratio.toFixed(2)} must be >= 7`);
          if (cardStyle === 'high-contrast') {
            assert.equal(bg, '#ffffff');
            assert.equal(fg, '#000000');
          }
        } finally {
          rt.destroy();
        }
      }
    }
  }
});

test('prompt-card default clean card omits header bar when cardTitle is empty', async () => {
  const rt = await createRuntime(tool, hostFor(startDoc), {});
  try {
    const html = rt.getHydrated() as string;
    assert.ok(html.includes('p2i-clean'));
    assert.ok(html.includes('data-font="mono"'));
    assert.ok(!html.includes('class="p2i-header"'));
    assert.equal(rt.getHydratedString('{{bgColor}}'), '#ffffff');
    assert.equal(rt.getHydratedString('{{fgColor}}'), '#000000');
  } finally {
    rt.destroy();
  }
});

test('prompt-card styles adapt to brand token documents', async () => {
  const paperStart = await createRuntime(tool, hostFor(startDoc), { cardStyle: 'paper' });
  const paperDemo = await createRuntime(tool, hostFor(demoDoc), { cardStyle: 'paper' });
  const termStart = await createRuntime(tool, hostFor(startDoc), { cardStyle: 'terminal' });
  const termDemo = await createRuntime(tool, hostFor(demoDoc), { cardStyle: 'terminal' });
  try {
    assert.notEqual(
      paperStart.getHydratedString('{{bgColor}}') + '|' + paperStart.getHydratedString('{{accentColor}}'),
      paperDemo.getHydratedString('{{bgColor}}') + '|' + paperDemo.getHydratedString('{{accentColor}}'),
      'paper style should respond to active design-system tokens',
    );
    assert.notEqual(
      termStart.getHydratedString('{{bgColor}}') + '|' + termStart.getHydratedString('{{accentColor}}'),
      termDemo.getHydratedString('{{bgColor}}') + '|' + termDemo.getHydratedString('{{accentColor}}'),
      'terminal style should respond to active design-system tokens',
    );
  } finally {
    paperStart.destroy();
    paperDemo.destroy();
    termStart.destroy();
    termDemo.destroy();
  }
});

test('prompt-card examples all hydrate cleanly across lolly-start and lolly-demo', async () => {
  const examples = (tool.manifest as any).examples as Array<{ label: string; values: Record<string, unknown> }>;
  const styles = new Set(examples.map((e) => e.values.cardStyle).filter(Boolean));
  for (const needed of ['paper', 'terminal', 'editorial', 'high-contrast']) {
    assert.ok(styles.has(needed), `examples must include cardStyle "${needed}"`);
  }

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
