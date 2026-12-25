// SPDX-License-Identifier: MPL-2.0
// Chart presentation hints (sectionIcons, denseSections, chartIntent picker,
// examples) and style preset contracts (including sanctuary and brutal).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInputModel } from '../engine/src/inputs.ts';
import { iconNames } from '../shells/web/src/lib/icons.ts';

type InputDef = {
  id: string;
  section?: string;
  display?: string;
  options?: Array<{ value: string; label?: string; group?: string; glyph?: string }>;
};
type Manifest = {
  version: string;
  render: {
    sectionIcons?: Record<string, string>;
    denseSections?: string[];
  };
  examples?: Array<{ label: string; values: Record<string, unknown> }>;
  inputs: InputDef[];
};

const manifest = JSON.parse(readFileSync(new URL('../community/chart/tool.json', import.meta.url), 'utf8')) as Manifest;
const hooksSource = readFileSync(new URL('../community/chart/hooks.js', import.meta.url), 'utf8');
const templateSource = readFileSync(new URL('../community/chart/template.html', import.meta.url), 'utf8');
const byId = new Map(manifest.inputs.map((i) => [i.id, i]));
const declaredSections = new Set(manifest.inputs.map((i) => i.section).filter((s): s is string => Boolean(s)));
const registeredIcons = new Set<string>(iconNames);

type ModelRow = { id: string; value: unknown; isDirty?: boolean };

async function loadHooks(): Promise<{ onInit: (ctx: { model: ModelRow[] }) => Promise<Record<string, unknown>> }> {
  const fn = new Function('host', `${hooksSource}\nreturn { onInit, onInput, beforeExport, afterExport };`);
  return fn({
    profile: { id: 'lolly-demo', label: 'Lolly Demo' },
    log: () => {},
  });
}

function modelWith(values: Record<string, unknown> = {}, dirtyIds: string[] = []): ModelRow[] {
  const dirty = new Set(dirtyIds);
  return buildInputModel(manifest as never, { initial: values as never }).map((i) => ({
    id: i.id,
    value: i.value,
    isDirty: dirty.has(i.id),
  }));
}

test('sectionIcons maps every declared chart section to a registered shell icon', () => {
  const icons = manifest.render.sectionIcons ?? {};
  for (const sec of declaredSections) {
    assert.ok(icons[sec], `missing section icon for "${sec}"`);
    assert.ok(registeredIcons.has(icons[sec]), `unknown icon "${icons[sec]}" for section "${sec}"`);
  }
  for (const [sec, icon] of Object.entries(icons)) {
    assert.ok(declaredSections.has(sec), `sectionIcons names undeclared section "${sec}"`);
    assert.ok(registeredIcons.has(icon), `sectionIcons uses unknown icon "${icon}"`);
  }
});

test('denseSections names real chart sections with no duplicates', () => {
  const dense = manifest.render.denseSections ?? [];
  assert.ok(dense.length >= 10, 'expected dense layout for fine-tune sections');
  assert.equal(new Set(dense).size, dense.length, 'denseSections must not repeat names');
  for (const sec of dense) {
    assert.ok(declaredSections.has(sec), `denseSections names undeclared section "${sec}"`);
  }
});

test('chartIntent uses a picker with unique schema-valid glyphs', () => {
  const intent = byId.get('chartIntent');
  assert.ok(intent);
  assert.equal(intent.display, 'picker');
  const pattern = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.-]+$/;
  const seen = new Set<string>();
  for (const opt of intent.options ?? []) {
    const glyph = opt.glyph;
    assert.ok(typeof glyph === 'string', `chartIntent.${opt.value} needs a glyph`);
    assert.ok(glyph.length <= 900 && pattern.test(glyph), `chartIntent.${opt.value} glyph invalid`);
    assert.match(glyph, /^M/, `chartIntent.${opt.value} glyph must start with M`);
    assert.ok(!seen.has(glyph), `chartIntent.${opt.value} duplicates another glyph`);
    seen.add(glyph);
  }
});

test('every chart example uses real inputs and valid option values', () => {
  const examples = manifest.examples ?? [];
  assert.ok(examples.some((e) => e.values.chartStyle === 'editorial'), 'missing editorial example');
  assert.ok(examples.some((e) => e.values.chartStyle === 'technical'), 'missing technical example');
  for (const ex of examples) {
    for (const [key, value] of Object.entries(ex.values)) {
      const input = byId.get(key);
      assert.ok(input, `${ex.label}: unknown input "${key}"`);
      if (input.options && typeof value === 'string') {
        assert.ok(input.options.some((o) => o.value === value), `${ex.label}: "${value}" not in ${key}.options`);
      }
    }
  }
});

test('sanctuary and brutal presets apply defaults, respect dirty overrides, and stay token-driven', async () => {
  const hooks = await loadHooks();

  const sanctuary = await hooks.onInit({ model: modelWith({ chartStyle: 'sanctuary', chartType: 'bar' }) });
  const sanctuaryState = JSON.parse(String(sanctuary._state));
  assert.equal(sanctuaryState.cfg.chartStyle, 'sanctuary');
  assert.equal(sanctuaryState.cfg.showGrid, true);
  assert.equal(sanctuaryState.cfg.titleWeight, 500);
  assert.equal(sanctuaryState.cfg.barPadding, 0.34);
  assert.equal(sanctuaryState.spec.theme.motion.staggerMs, 65);

  const sanctuaryOverride = await hooks.onInit({
    model: modelWith({ chartStyle: 'sanctuary', titleWeight: 700, barPadding: 0.1 }, ['titleWeight', 'barPadding']),
  });
  const sanctuaryOverrideState = JSON.parse(String(sanctuaryOverride._state));
  assert.equal(sanctuaryOverrideState.cfg.titleWeight, 700);
  assert.equal(sanctuaryOverrideState.cfg.barPadding, 0.1);

  const brutal = await hooks.onInit({ model: modelWith({ chartStyle: 'brutal', chartType: 'bar' }) });
  const brutalState = JSON.parse(String(brutal._state));
  assert.equal(brutalState.cfg.chartStyle, 'brutal');
  assert.equal(brutalState.cfg.cornerRadius, 0);
  assert.equal(brutalState.cfg.titleWeight, 800);
  assert.equal(brutalState.cfg.showValues, true);
  assert.equal(brutalState.cfg.lineWidth, 5);
  assert.equal(brutalState.spec.theme.motion.staggerMs, 30);

  const brutalOverride = await hooks.onInit({
    model: modelWith({ chartStyle: 'brutal', cornerRadius: 8, showValues: false }, ['cornerRadius', 'showValues']),
  });
  const brutalOverrideState = JSON.parse(String(brutalOverride._state));
  assert.equal(brutalOverrideState.cfg.cornerRadius, 8);
  assert.equal(brutalOverrideState.cfg.showValues, false);

  // Template renders both styles through active ink color, never hardcoded black/white frames.
  assert.match(templateSource, /cfg\.chartStyle === 'sanctuary'/);
  assert.match(templateSource, /cfg\.chartStyle === 'brutal'/);
  assert.match(templateSource, /style-frame/);
});
