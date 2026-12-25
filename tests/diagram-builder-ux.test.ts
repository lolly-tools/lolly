// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { makeGeomApi } from '../engine/src/geom-api.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { parseUrlState, serializeUrlState } from '../engine/src/url-mode.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = new URL('../community/', import.meta.url);
const VOCAB_URL = new URL('../schemas/section-vocabulary.json', import.meta.url);

const tool: any = await loadTool('diagram-builder', (path) =>
  readFile(new URL(path, COMMUNITY), 'utf8'),
);
const vocab = JSON.parse(await readFile(VOCAB_URL, 'utf8')) as {
  sections: Record<string, { band: string; glyph: string }>;
};

const EXPECTED_SECTIONS = ['Style', 'Arrow defaults', 'Layout', 'Advanced'];
const ORIGINAL_EXAMPLES = [
  'Minimal',
  'Editorial',
  'Soft depth',
  'Flow',
  'Studio',
  'Stack',
  'Circuit',
  'Story',
];
const NEW_EXAMPLES = ['Architecture', 'Executive org', 'Blueprint'];

test('diagram-builder enables denseSections for all four sidebar sections', () => {
  const manifest = tool.manifest;
  assert.equal(manifest.version, '1.11.0');
  assert.deepEqual(manifest.render.denseSections, EXPECTED_SECTIONS);

  const declaredSections = [
    ...new Set(
      manifest.inputs
        .map((input: { section?: string }) => input.section)
        .filter((name: string | undefined): name is string => Boolean(name)),
    ),
  ];
  assert.deepEqual(declaredSections, EXPECTED_SECTIONS);

  for (const name of EXPECTED_SECTIONS) {
    assert.ok(
      Object.hasOwn(manifest.render.sectionIcons, name),
      `sectionIcons must include ${name}`,
    );
    assert.ok(
      Object.hasOwn(vocab.sections, name),
      `section vocabulary must include ${name}`,
    );
  }
});

test('diagram-builder keeps primary source and look inputs at top of sidebar', () => {
  const manifest = tool.manifest;
  const flatIds = manifest.inputs
    .filter((input: { section?: string }) => !input.section)
    .map((input: { id: string }) => input.id);

  assert.equal(manifest.render.themeChoicesAfter, 'look');
  for (const id of ['look', 'lineFinish', 'linkMotion', 'diagramPreset', 'diagramType', 'source', 'title']) {
    assert.ok(flatIds.includes(id), `${id} should remain ungrouped at top`);
  }
});

test('diagram-builder preserves existing examples and adds three clean curated examples', async () => {
  const examples = tool.manifest.examples as Array<{
    label: string;
    values: NonNullable<Parameters<typeof createRuntime>[2]>;
  }>;
  const labels = examples.map((example) => example.label);

  assert.equal(examples.length, ORIGINAL_EXAMPLES.length + NEW_EXAMPLES.length);
  for (const label of [...ORIGINAL_EXAMPLES, ...NEW_EXAMPLES]) {
    assert.ok(labels.includes(label), `missing example: ${label}`);
  }

  for (const label of NEW_EXAMPLES) {
    const example = examples.find((item) => item.label === label);
    assert.ok(example, `example not found: ${label}`);
    const runtime = await createRuntime(
      tool,
      baseHost({ geom: makeGeomApi(), color: makeColorApi() }),
      example.values,
    );
    try {
      const html = runtime.getHydrated() as string;
      const dom = new JSDOM(html);
      const svg = dom.window.document.querySelector('svg');
      assert.ok(svg, `${label} must render an SVG`);
      assert.ok(svg.querySelectorAll('[data-diagram-node]').length >= 4, `${label} has nodes`);
      assert.ok(svg.querySelectorAll('text').length >= 4, `${label} has live text`);
      assert.equal(
        svg.querySelectorAll('filter, linearGradient, radialGradient, marker').length,
        0,
        `${label} must emit portable SVG only`,
      );
      assert.doesNotMatch(
        html,
        /NaN|Infinity|Could not build|need more space|characters are missing/,
        `${label} must render without warnings or invalid coordinates`,
      );

      const query = serializeUrlState(runtime.getModel());
      const parsed = parseUrlState(query, tool.manifest);
      assert.equal(parsed.values.look, example.values.look, `${label} URL round-trip look`);
      dom.window.close();
    } finally {
      runtime.destroy();
    }
  }
});

test('diagram-builder manifest copy avoids banned characters and hidden unicode', async () => {
  const raw = await readFile(new URL('diagram-builder/tool.json', COMMUNITY), 'utf8');
  assert.doesNotMatch(raw, /[\u2014\u00a7\u200b-\u200f\u202a-\u202e\ufeff]/);
});
