// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { createNodeHookExecutor } from '../packages/node-shell/src/hook-worker.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { hasIcon } from '../shells/web/src/lib/icons.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = new URL('../community/', import.meta.url);
const fetchTool = (path: string) => readFile(new URL(path, COMMUNITY), 'utf8');
const doc = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
const sectionVocab = JSON.parse(await readFile(new URL('../schemas/section-vocabulary.json', import.meta.url), 'utf8')) as {
  sections: Record<string, { band: string; glyph: string }>;
};

const STYLES = ['classic', 'sanctuary', 'editorial', 'bold', 'ticket', 'minimal'] as const;
const GROUNDS = ['tint', 'surface', 'lead', 'ink'] as const;

// Pre-upgrade SHA-256 baselines captured on 1.4.0 before adding style support.
const DEFAULT_CARD_SHA = '159d991f17c5ae097eab6834c891b5af4015f0c0abc31397644b8e92e5ecf69c';
const DEFAULT_MONTH_SHA = 'ea76df7592f0914478325a8300c4b39cb6dae84ddf7817cdf0e9b3a8e0543163';
const DEFAULT_ICS_SHA = 'd8728c4a42b21000dabc9ad45ae4acd5e80e78fe24a10a0c0233df079634ee94';

const CARD_SEED = {
  eventName: 'Team meeting',
  meetingTime: '2026-09-14T09:30',
  meetingEndTime: '2026-09-14T10:30',
  city: 'Nuremberg',
  description: 'Agenda in the doc.',
  url: 'https://example.com/a',
  reminder: '15',
};

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const unstamped = (ics: string) => ics.replace(/^DTSTAMP:.*$/gm, 'DTSTAMP:');

function tokenHost() {
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async (opts = {}) => createTokenSet(doc, opts),
      resolve: async (path: string, opts = {}) => createTokenSet(doc, opts).resolve(path),
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

const tool: any = await loadTool('calendar-ics', fetchTool);

test('calendar-ics 1.5.0 declares styles, dense sections, valid section icons, and curated examples', () => {
  assert.equal(tool.manifest.version, '1.5.0');
  assert.equal(tool.manifest.isolate, true);
  assert.ok(analyseIsolation(tool.hooksSource!).clean, 'hooks remain isolation-clean');

  const styleInput = tool.manifest.inputs.find((i: any) => i.id === 'style');
  assert.ok(styleInput, 'style input exists');
  assert.equal(styleInput.default, 'classic');
  assert.deepEqual(
    (styleInput.options as Array<{ value: string }>).map((o) => o.value),
    [...STYLES],
  );

  const render = tool.manifest.render as {
    denseSections?: string[];
    sectionIcons?: Record<string, string>;
  };
  assert.ok(Array.isArray(render.denseSections) && render.denseSections.length >= 2, 'denseSections configured');
  const usedSections = new Set<string>(tool.manifest.inputs.flatMap((i: any) => i.section ? [i.section] : []));
  for (const section of render.denseSections) {
    assert.ok(usedSections.has(section), `denseSection "${section}" is used`);
  }
  for (const section of usedSections) {
    assert.ok(sectionVocab.sections[section], `section "${section}" is in section-vocabulary.json`);
    const glyph = render.sectionIcons?.[section];
    assert.ok(glyph && hasIcon(glyph), `section "${section}" has valid shell icon "${glyph}"`);
  }

  const examples = tool.manifest.examples ?? [];
  assert.ok(examples.length >= 4 && examples.length <= 6, 'curated examples present');
  const declared = new Set(tool.manifest.inputs.map((i: any) => i.id));
  for (const ex of examples) {
    for (const key of Object.keys(ex.values)) {
      assert.ok(declared.has(key), `example "${ex.label}" sets declared input "${key}"`);
    }
  }
  const exStyles = new Set(examples.map((ex: any) => ex.values.style));
  assert.equal(exStyles.size, 5, 'examples showcase all five non-classic styles');
});

test('default classic output and .ics export stay byte-identical to 1.4.0', async () => {
  const card = await createRuntime(tool, baseHost(), CARD_SEED);
  const cardExplicit = await createRuntime(tool, baseHost(), { ...CARD_SEED, style: 'classic' });
  const cardUnknown = await createRuntime(tool, baseHost(), { ...CARD_SEED, style: 'nonexistent' });
  const month = await createRuntime(tool, baseHost(), { view: 'month', month: '2026-09' });
  try {
    assert.equal(sha256(card.getHydrated()), DEFAULT_CARD_SHA);
    assert.equal(sha256(cardExplicit.getHydrated()), DEFAULT_CARD_SHA);
    assert.equal(sha256(cardUnknown.getHydrated()), DEFAULT_CARD_SHA);
    assert.ok(!card.getHydrated().includes('data-style='), 'classic omits data-style attribute');
    assert.equal(sha256(month.getHydrated()), DEFAULT_MONTH_SHA);
    assert.equal(sha256(unstamped(card.getHydratedString('{{{ics}}}'))), DEFAULT_ICS_SHA);
  } finally {
    card.destroy();
    cardExplicit.destroy();
    cardUnknown.destroy();
    month.destroy();
  }
});

test('every style hydrates cleanly across grounds and views while preserving .ics output', async () => {
  const colorApi = makeColorApi();
  const host = tokenHost();
  for (const style of STYLES) {
    for (const ground of GROUNDS) {
      const rt = await createRuntime(tool, host, { ...CARD_SEED, style, ground });
      try {
        assert.deepEqual(rt.hookErrors, [], `${style}/${ground}`);
        const html = rt.getHydrated();
        if (style === 'classic') {
          assert.ok(!html.includes('data-style='));
        } else {
          assert.ok(html.includes(`data-style="${style}"`), `${style}/${ground}: emits data-style`);
        }
        assert.equal(sha256(unstamped(rt.getHydratedString('{{{ics}}}'))), DEFAULT_ICS_SHA,
          `${style}/${ground}: .ics output unchanged`);
        const ink = rt.getHydratedString('{{surfaceInk}}');
        const paper = rt.getHydratedString('{{surfacePaper}}');
        const accent = rt.getHydratedString('{{surfaceAccent}}');
        const onAccent = rt.getHydratedString('{{surfaceOnAccent}}');
        assert.ok(colorApi.contrast(ink, paper) >= 4.5, `${style}/${ground}: ink/paper contrast`);
        assert.ok(colorApi.contrast(onAccent, accent) >= 4.5, `${style}/${ground}: onAccent/accent contrast`);
      } finally {
        rt.destroy();
      }
    }

    const monthRt = await createRuntime(tool, host, { view: 'month', month: '2026-09', style });
    try {
      assert.deepEqual(monthRt.hookErrors, [], `${style}/month`);
      const html = monthRt.getHydrated();
      assert.ok(html.includes('cm-grid'), `${style}/month: renders month grid`);
      if (style !== 'classic') assert.ok(html.includes(`data-style="${style}"`));
    } finally {
      monthRt.destroy();
    }
  }
});

test('new styles keep zero hardcoded SUSE greens and pass isolated worker parity', async () => {
  const css = await readFile(new URL('calendar-ics/styles.css', COMMUNITY), 'utf8');
  const cardBlock = css.slice(
    css.indexOf('/* ── Event card visual styles'),
    css.indexOf('/* ── Month grid (view=month)'),
  );
  const monthBlock = css.slice(css.indexOf('/* ── Month grid visual styles'));
  const styleBlock = `${cardBlock}\n${monthBlock}`;
  assert.ok(cardBlock.length > 500 && monthBlock.length > 300, 'new style CSS blocks present');
  for (const style of STYLES.slice(1)) {
    assert.ok(cardBlock.includes(`[data-style="${style}"] .cal-card`), `card CSS for ${style}`);
    assert.ok(monthBlock.includes(`[data-style="${style}"] .cm-grid`), `month grid CSS for ${style}`);
  }
  assert.ok(!/#(?:30ba78|0c322c|0c9f6a)/i.test(styleBlock), 'no hardcoded SUSE greens in new styles');
  assert.ok(!/\b(?:border-left|border-right|border-top|border-bottom)\s*:[^;]*--brand-(?:primary|secondary)/i.test(styleBlock),
    'no one-sided accent borders in new styles');

  const host = tokenHost();
  for (const ex of tool.manifest.examples ?? []) {
    const inRealm = await createRuntime(tool, host, ex.values);
    const worker = await createRuntime(tool, host, ex.values, {
      hookExecutor: createNodeHookExecutor({ allowInRealmFallback: false }),
    });
    try {
      assert.deepEqual(inRealm.hookErrors, [], ex.label);
      assert.deepEqual(worker.hookErrors, [], ex.label);
      assert.equal(worker.getHydrated(), inRealm.getHydrated(), `${ex.label}: worker parity`);
    } finally {
      inRealm.destroy();
      worker.destroy();
    }
  }
});
