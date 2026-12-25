// SPDX-License-Identifier: MPL-2.0
/**
 * Agenda manifest UX, Look section, denseSections, and curated examples.
 *
 * Keeps the first-open form focused, verifies every example renders through
 * the engine with the declared layout/style/motion, and confirms default
 * values stay free of hardcoded brand greens.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMUNITY = join(ROOT, 'community');
const SKIP = !existsSync(COMMUNITY) && 'community pack not mounted';
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');
const tool: any = SKIP ? null : await loadTool('agenda', fetchFile);

function readDoc(rt: any): any {
  const html = rt.getHydrated();
  const match = /data-ag-document>([\s\S]*?)<\/script>/.exec(html);
  assert.ok(match, 'rendered agenda contains data-ag-document island');
  return JSON.parse(match[1]!);
}

test('agenda organizes visual controls in Look and marks secondary sections dense', { skip: SKIP }, () => {
  const manifest = tool.manifest;
  assert.equal(manifest.version, '1.8.0');
  assert.equal(manifest.isolate, true);

  const byId = new Map<string, any>(manifest.inputs.map((i: any) => [i.id, i]));
  for (const id of ['style', 'strictPalette', 'backdrop', 'motion']) {
    assert.equal(byId.get(id)?.section, 'Look', `${id} lives in Look`);
  }
  assert.equal(manifest.render.sectionIcons?.Look, 'palette');

  const vocab = JSON.parse(readFileSync(join(ROOT, 'schemas', 'section-vocabulary.json'), 'utf8'));
  assert.equal(vocab.sections.Look.band, 'style');
  assert.equal(vocab.sections.Look.glyph, 'palette');

  const declaredSections = new Set<string>(
    manifest.inputs.flatMap((i: any) => (i.section ? [i.section] : [])),
  );
  const dense: string[] = manifest.render.denseSections ?? [];
  assert.deepEqual(dense, [
    'What to show',
    'Board headings',
    'Screen content',
    'Presentation',
    'Export',
    'Event details',
  ]);
  for (const name of dense) {
    assert.ok(declaredSections.has(name), `dense section "${name}" exists in inputs`);
  }

  const flat = manifest.inputs.filter((i: any) => !i.section).map((i: any) => i.id);
  assert.deepEqual(flat, ['title', 'subtitle', 'pageSize', 'logo', 'sessions', 'layout', 'now', 'tz']);

  // Existing defaults stay untouched.
  assert.equal(byId.get('layout')?.default, 'overview');
  assert.equal(byId.get('style')?.default, 'festival');
  assert.equal(byId.get('strictPalette')?.default, true);
  assert.equal(byId.get('motion')?.default, 'calm');
});

test('agenda keeps the first two examples and renders all six curated examples', { skip: SKIP }, async () => {
  const examples: Array<{ label: string; values: Record<string, InputValue> }> = tool.manifest.examples;
  assert.equal(examples.length, 6);
  assert.deepEqual(examples[0], { label: 'Programme list', values: { layout: 'list' } });
  assert.deepEqual(examples[1], {
    label: 'Now and next',
    values: { layout: 'board', now: '2026-10-14T10:05' },
  });

  const byId = new Map<string, any>(tool.manifest.inputs.map((i: any) => [i.id, i]));
  const layouts = new Set<string>();
  const styles = new Set<string>();

  for (const example of examples) {
    for (const [key, val] of Object.entries(example.values)) {
      const def = byId.get(key);
      assert.ok(def, `${example.label}: unknown input "${key}"`);
      if (def.options) {
        assert.ok(
          def.options.some((o: any) => o.value === val),
          `${example.label}: "${String(val)}" is a valid option for ${key}`,
        );
      }
    }
    const rt = await createRuntime(tool, baseHost(), example.values);
    const html = rt.getHydrated();
    assert.ok(html.length > 0, `${example.label}: renders non-empty HTML`);
    const doc = readDoc(rt);
    layouts.add(doc.layout);
    styles.add(doc.look);
    if (example.values.layout) assert.equal(doc.layout, example.values.layout, `${example.label}: layout`);
    if (example.values.style) assert.equal(doc.look, example.values.style, `${example.label}: style`);
    if (example.values.motion) assert.equal(doc.motion, example.values.motion, `${example.label}: motion`);
  }

  assert.ok(layouts.size >= 5, `examples cover at least 5 layouts, got ${layouts.size}`);
  assert.ok(styles.size >= 5, `examples cover at least 5 styles, got ${styles.size}`);
});

test('agenda styles stay free of hardcoded SUSE greens', { skip: SKIP }, async () => {
  const suseGreens = ['#30ba78', '#0c322c', '#90ebcd'];
  const styleOptions: Array<{ value: string }> = tool.manifest.inputs.find((i: any) => i.id === 'style').options;
  assert.equal(styleOptions.length, 10);

  for (const opt of styleOptions) {
    const rt = await createRuntime(tool, baseHost(), { style: opt.value, brandLogo: false });
    const markup = rt.getHydrated().replace(/<script[\s\S]*?<\/script>/gi, '').toLowerCase();
    for (const hex of suseGreens) {
      assert.equal(markup.includes(hex), false, `${opt.value} does not hardcode ${hex}`);
    }
  }
});
