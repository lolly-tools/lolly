// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import { createMockHost } from '@lolly-tools/core';
import { readToolDefaults } from '../engine/src/tool-defaults.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { modelToValues, type InputSpec, type InputValue } from '../engine/src/inputs.ts';
import { parseUrlState, serializeUrlState } from '../engine/src/url-mode.ts';
import type { LoadedTool } from '../engine/src/loader.ts';
import { rowFromToolSession, rowFromBatchRow } from '../shells/web/src/pro/folder-rows.ts';
import { storeZip } from '../engine/src/zip.ts';
import { readLollyFile } from '../packages/node-shell/src/lolly-file.ts';

const ground: InputSpec = { id: 'ground', type: 'select', default: 'tint', options: ['tint', 'surface', 'ink', 'lead'].map(value => ({ value })) };
const inputs: InputSpec[] = [
  ground,
  { id: 'brandLogo', type: 'boolean', default: true },
  { id: 'heading', type: 'text', default: 'Northwind', bindToProfile: 'company' },
  { id: 'count', type: 'number', default: 2, min: 0, max: 10 },
  { id: 'rows', type: 'blocks', fields: [{ id: 'ground', type: 'select', options: [{ value: 'surface' }, { value: 'ink' }] }] },
  { id: 'position', type: 'vector', fields: [{ id: 'x', min: 0, max: 10, default: 0 }] },
  { id: 'data', type: 'table' },
  { id: 'color', type: 'color', default: '#24364b' },
  { id: 'source', type: 'file' },
];
const tool: LoadedTool = {
  manifest: { id: 'northwind-card', name: 'Northwind card', version: '1.0.0', engineVersion: '^1.0.0', status: 'community', inputs,
    render: { width: 100, height: 100, formats: ['svg'] }, hooks: { onInit: true } },
  trustClass: 'development-unsigned', styles: null, hooksUrl: null, textTemplates: {}, textTemplateErrors: {},
  template: '{{ground}}/{{heading}}/{{seen}}',
  hooksSource: 'function onInit({model}) { return {seen: model.find(input => input.id === "ground").value}; }',
};
const document = (block: unknown): Record<string, unknown> => ({ $extensions: { [TOKEN_EXT]: { toolDefaults: block } } });
const defaults = (all: Record<string, unknown> = {}, local: Record<string, unknown> = {}) =>
  document({ schemaVersion: 1, all, tools: { [tool.manifest.id]: local } });
const at = `/$extensions/${TOKEN_EXT}/toolDefaults`;

function hostFor(doc: unknown, company?: string) {
  const host = createMockHost({ profile: (company === undefined ? {} : { company }) as Parameters<typeof createMockHost>[0] extends { profile?: infer P } | undefined ? P : never });
  host.tokens = {
    get: async () => createTokenSet(doc), colors: async () => [], themes: async () => [],
    resolve: async ref => createTokenSet(doc).resolve(ref),
    snapshot: async () => ({ document: doc, system: null, version: null, selection: {} }),
  };
  return host;
}

test('reader applies all then per-tool values, using only declared inputs', () => {
  const reading = readToolDefaults(defaults({ ground: 'surface', brandLogo: false, ornament: 'plain' }, { ground: 'ink', count: 0 }), tool.manifest);
  assert.deepEqual(reading, { values: { ground: 'ink', brandLogo: false, count: 0 }, issues: [] });
});

test('invalid entries are refused at their paths and valid siblings still apply', () => {
  const reading = readToolDefaults(defaults({ ground: 'surface', brandLogo: 'false', count: 3 }, { ground: 'ocean', count: 50, heading: 'Harbour', unknown: true }), tool.manifest);
  assert.deepEqual(reading.values, { ground: 'surface', heading: 'Harbour' });
  assert.deepEqual(reading.issues.map(issue => issue.path), [
    `${at}/all/brandLogo`, `${at}/all/count`, `${at}/tools/northwind-card/ground`, `${at}/tools/northwind-card/count`, `${at}/tools/northwind-card/unknown`,
  ]);
});

test('reader validates nested options, vector numbers and table cells independently', () => {
  const reading = readToolDefaults(defaults({ ground: 'surface' }, {
    rows: [{ ground: 'ocean' }], position: { x: '3' }, data: { columns: ['a'], rows: [[4]] }, brandLogo: false,
  }), tool.manifest);
  assert.deepEqual(reading.values, { ground: 'surface', brandLogo: false });
  assert.deepEqual(reading.issues.map(issue => issue.path), [
    `${at}/tools/northwind-card/rows/0/ground`, `${at}/tools/northwind-card/position/x`, `${at}/tools/northwind-card/data/rows/0/0`,
  ]);
});

test('absent blocks are inert; malformed containers and versions give paths', () => {
  for (const doc of [null, {}, { $extensions: {} }]) assert.deepEqual(readToolDefaults(doc, tool.manifest), { values: {}, issues: [] });
  for (const [block, path] of [[null, at], [{ all: { ground: 'surface' } }, `${at}/schemaVersion`], [{ schemaVersion: 2 }, `${at}/schemaVersion`]] as const) {
    const reading = readToolDefaults(document(block), tool.manifest);
    assert.deepEqual(reading.values, {});
    assert.equal(reading.issues[0]?.path, path);
  }
  assert.deepEqual(readToolDefaults(document({ schemaVersion: 1, all: [], tools: { [tool.manifest.id]: { ground: 'ink' } } }), tool.manifest).values, { ground: 'ink' });
  assert.deepEqual(readToolDefaults(document({ schemaVersion: 1, all: { ground: 'surface' }, tools: [] }), tool.manifest).values, { ground: 'surface' });
});

test('reader copies structured values and escapes diagnostic pointers', () => {
  const doc = defaults({}, { rows: [{ ground: 'surface' }], 'bad/id~': true });
  const before = structuredClone(doc);
  const reading = readToolDefaults(doc, tool.manifest);
  assert.equal(reading.issues[0]?.path, `${at}/tools/northwind-card/bad~1id~0`);
  (reading.values.rows as Array<Record<string, string>>)[0]!.ground = 'ink';
  assert.deepEqual(doc, before);
});

test('colour and file defaults use the input model value checks', () => {
  const reading = readToolDefaults(defaults({ color: 'not a colour', ground: 'surface' }, { source: { name: 'missing-bytes' } }), tool.manifest);
  assert.deepEqual(reading.values, { ground: 'surface' });
  assert.deepEqual(reading.issues.map(issue => issue.path), [`${at}/all/color`, `${at}/tools/northwind-card/source`]);
  assert.deepEqual(readToolDefaults(defaults({ color: '{color.semantic.text}' }), tool.manifest).values, { color: '{color.semantic.text}' });
});

test('font-family selects keep their existing open option semantics', () => {
  const fontTool = { id: 'northwind-card', inputs: [{ id: 'face', type: 'select' as const, brandFonts: true, options: [{ value: 'auto' }] }] };
  assert.deepEqual(readToolDefaults(defaults({}, { face: 'Northwind Sans' }), fontTool), { values: { face: 'Northwind Sans' }, issues: [] });
});

test('token schema admits the block and pins all to the canonical registry', () => {
  const schema = JSON.parse(readFileSync(new URL('../schemas/tokens.schema.json', import.meta.url), 'utf8'));
  const registry = JSON.parse(readFileSync(new URL('../schemas/canonical-inputs.json', import.meta.url), 'utf8'));
  const validate = new Ajv({ strict: false }).compile(schema);
  assert.equal(validate(defaults({ ground: 'surface' }, { count: 3 })), true);
  for (const block of [{ all: {} }, { schemaVersion: 2 }, { schemaVersion: 1, all: { count: 1 } }, { schemaVersion: 1, tools: { card: [] } }]) assert.equal(validate(document(block)), false);
  const registered = schema.properties.$extensions.properties[TOKEN_EXT].properties.toolDefaults.properties.all.propertyNames.enum;
  assert.deepEqual([...registered].sort(), Object.keys(registry.inputs).sort());
  for (const id of ['ground', 'brandLogo', 'logoSize', 'ornament']) assert.ok(Object.hasOwn(registry.inputs, id));
});

test('runtime applies stated defaults before onInit as supplied values', async () => {
  const runtime = await createRuntime(tool, hostFor(defaults({ ground: 'surface' })));
  try {
    assert.equal(runtime.getHydrated(), 'surface/Northwind/surface');
    assert.equal(runtime.getModel().find(input => input.id === 'ground')?.isDirty, true);
  } finally { runtime.destroy(); }
});

test('runtime preserves the precedence of seeds above design-system defaults', async () => {
  const doc = defaults({ ground: 'surface', heading: 'Shared' }, { ground: 'ink', heading: 'Tool' });
  const stages = [{ ground: 'tint' }, { ground: 'lead' }, { ground: 'surface' }, { ground: 'ink' }];
  const seed: Record<string, string> = {};
  for (const stage of stages) {
    Object.assign(seed, stage);
    const runtime = await createRuntime(tool, hostFor(doc, 'Person'), seed);
    try {
      const values = modelToValues(runtime.getModel());
      assert.equal(values.ground, stage.ground);
      assert.equal(values.heading, 'Person');
    } finally { runtime.destroy(); }
  }
  const runtime = await createRuntime(tool, hostFor(doc, 'Person'), { heading: '' });
  try { assert.equal(modelToValues(runtime.getModel()).heading, ''); } finally { runtime.destroy(); }
});

test('hand-written links fill missing inputs and full share links keep their values', async () => {
  const host = hostFor(defaults({ ground: 'surface', brandLogo: true }));
  const linked = await createRuntime(tool, host, parseUrlState('ground=ink&brandLogo=false', tool.manifest).values);
  try {
    assert.equal(modelToValues(linked.getModel()).ground, 'ink');
    assert.equal(modelToValues(linked.getModel()).brandLogo, false);
    const query = serializeUrlState(linked.getModel());
    const reopened = await createRuntime(tool, hostFor(defaults({ ground: 'lead' })), parseUrlState(query, tool.manifest).values);
    try { assert.deepEqual(modelToValues(reopened.getModel()), modelToValues(linked.getModel())); } finally { reopened.destroy(); }
  } finally { linked.destroy(); }
});

test('saved sessions take no defaults, even when the old record omitted an input', async () => {
  const host = hostFor(defaults({ ground: 'surface', brandLogo: false }));
  host.tokens!.snapshot = async () => { throw new Error('A restore must not read defaults'); };
  for (const values of [{}, { ground: 'ink' }] as Record<string, InputValue>[]) {
    const runtime = await createRuntime(tool, host, values, { savedSession: true });
    try {
      assert.equal(modelToValues(runtime.getModel()).ground, values.ground ?? 'tint');
      assert.equal(modelToValues(runtime.getModel()).brandLogo, true);
    } finally { runtime.destroy(); }
  }
  assert.deepEqual(host.inspect.logs, []);
  assert.equal(rowFromToolSession({ __toolId: tool.manifest.id }).savedSession, true);
  assert.equal(rowFromBatchRow({ toolId: tool.manifest.id }, []).savedSession, true);
});

test('runtime logs each refused path and still applies valid values', async () => {
  const host = hostFor(defaults({ ground: 'ocean', brandLogo: false }));
  const runtime = await createRuntime(tool, host);
  try {
    assert.equal(modelToValues(runtime.getModel()).ground, 'tint');
    assert.equal(modelToValues(runtime.getModel()).brandLogo, false);
    assert.ok(host.inspect.logs.some(line => line.level === 'warn' && line.msg.includes(`${at}/all/ground`)));
  } finally { runtime.destroy(); }
});

test('an older .lolly session with omitted inputs retains the manifest defaults', async () => {
  const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  const packed = storeZip([
    { name: 'manifest.json', bytes: encode({ format: 'lolly-share', formatVersion: 1, minReader: 1, tool: { id: tool.manifest.id }, kind: 'session' }) },
    { name: 'session.json', bytes: encode({ heading: 'Saved Northwind card' }) },
  ]);
  const restored = readLollyFile(packed);
  const runtime = await createRuntime(tool, hostFor(defaults({ ground: 'surface' })), restored.session as Record<string, InputValue>, { savedSession: true });
  try {
    assert.equal(modelToValues(runtime.getModel()).ground, 'tint');
    assert.equal(modelToValues(runtime.getModel()).heading, 'Saved Northwind card');
  } finally { runtime.destroy(); }
});

test('a host without a snapshot keeps manifest defaults', async () => {
  const runtime = await createRuntime(tool, createMockHost());
  try { assert.equal(modelToValues(runtime.getModel()).ground, 'tint'); } finally { runtime.destroy(); }
});

test('TUI mounts a real tool with defaults and skips them for a restored session', async () => {
  const { mountTool } = await import('../shells/tui/src/engine-render.ts');
  for (const savedSession of [false, true]) {
    const { runtime, manifest } = await mountTool('quote-card', hostFor(defaults({ ground: 'ink' })), '', {}, { savedSession });
    try {
      assert.equal(modelToValues(runtime.getModel()).ground, savedSession ? manifest.inputs.find(input => input.id === 'ground')?.default : 'ink');
    } finally { runtime.destroy(); }
  }
  const host = hostFor(defaults({ ground: 'surface' }));
  const { runtime } = await mountTool('quote-card', host);
  try {
    assert.equal(modelToValues(runtime.getModel()).ground, 'lead');
    assert.ok(host.inspect.logs.some(line => line.msg.includes(`${at}/all/ground`)));
  } finally { runtime.destroy(); }
});
