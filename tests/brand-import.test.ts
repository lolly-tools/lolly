// SPDX-License-Identifier: MPL-2.0
/**
 * Unit + cross-container equivalence tests for engine/src/brand-import.ts - 
 * the container-extraction layer that reassembles a Penpot/Tokens-Studio
 * token document out of the three shapes Penpot exports it in (monolithic
 * tokens.json, one-file-per-set, .penpot project zip).
 *
 * Run with: node --test tests/brand-import.test.ts
 */

import { createTokenSet } from '../engine/src/tokens.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  BRAND_IMPORT_MAX_DEPTH,
  BRAND_IMPORT_MAX_PART_CHARS,
  BRAND_IMPORT_MAX_SET_FILES,
  BRAND_IMPORT_MAX_TOKEN_DOCS,
  coerceTokensDoc,
  assembleTokenSetFiles,
  extractPenpotProject,
  summarizeTokensDoc,
  scanPenpotAppliedTokens,
} from '../engine/src/brand-import.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Real Penpot export samples live outside the repo (not checked in - see the
// task that added this suite); CI and other machines won't have them.
const MATERIALS_DIR = '/Users/andy/Desktop/penpot-start';
const SKIP_MATERIALS = !existsSync(MATERIALS_DIR) && 'penpot-start example materials not on this machine';

// ── coerceTokensDoc ─────────────────────────────────────────────────────────

test('coerceTokensDoc: a Tokens-Studio doc ($themes + $metadata, 2 sets) is source "tokens-studio"', () => {
  const doc = {
    global: { color: { brand: { $value: '#ff0000', $type: 'color' } } },
    dark: { color: { brand: { $value: '#880000', $type: 'color' } } },
    $themes: [{ name: 'Light', selectedTokenSets: { global: 'enabled' } }],
    $metadata: { tokenSetOrder: ['global', 'dark'] },
  };
  const r = coerceTokensDoc(doc);
  assert.equal(r.source, 'tokens-studio');
  assert.equal(r.doc, doc);
  assert.deepEqual(r.warnings, []);
});

test('coerceTokensDoc: a plain DTCG group doc (no $themes/$metadata) is source "dtcg"', () => {
  const doc = { color: { brand: { $value: '#ff0000', $type: 'color' } } };
  const r = coerceTokensDoc(doc);
  assert.equal(r.source, 'dtcg');
  assert.equal(r.doc, doc);
  assert.deepEqual(r.warnings, []);
});

test('coerceTokensDoc: non-object input → doc null + a typed warning', () => {
  for (const [input, expectedType] of [
    [null, 'null'],
    [[1, 2], 'an array'],
    ['nope', 'a string'],
    [42, 'a number'],
  ] as const) {
    const r = coerceTokensDoc(input);
    assert.equal(r.doc, null);
    assert.equal(r.warnings.length, 1);
    assert.ok(r.warnings[0]!.includes(expectedType), `expected warning to mention ${expectedType}, got: ${r.warnings[0]}`);
  }
});

test('coerceTokensDoc: excessive nesting and cyclic direct-JS inputs fail closed without throwing', () => {
  let deep: Record<string, unknown> = { $value: '#fff', $type: 'color' };
  for (let i = 0; i <= BRAND_IMPORT_MAX_DEPTH; i++) deep = { child: deep };
  const tooDeep = coerceTokensDoc(deep);
  assert.equal(tooDeep.doc, null);
  assert.ok(tooDeep.warnings.some((warning) => warning.includes('levels')));

  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  const cycle = coerceTokensDoc(cyclic);
  assert.equal(cycle.doc, null);
  assert.ok(cycle.warnings.some((warning) => warning.includes('cycle')));
});

// ── assembleTokenSetFiles ────────────────────────────────────────────────────

// Plan 320 S3: the older Tokens Studio format read as zero tokens with Install enabled.
test('coerceTokensDoc: the older Tokens Studio format (value/type) reads as tokens, with a warning', () => {
  const json = {
    core: {
      color: {
        navy: { value: '#1F3A93', type: 'color', description: 'Main blue' },
        sky: { value: '#4A6FE3', type: 'color', $extensions: { 'studio.tokens': { id: 'x' } } },
      },
      radius: { card: { value: '12', type: 'borderRadius' } },
    },
    $themes: [{ id: 't', name: 'Default', selectedTokenSets: { core: 'enabled' } }],
    $metadata: { tokenSetOrder: ['core'] },
  };
  const before = JSON.stringify(json);
  const r = coerceTokensDoc(json);
  assert.equal(JSON.stringify(json), before, 'the parsed input is never mutated');
  const navy = (r.doc!.core as any).color.navy;
  assert.deepEqual(navy, { $value: '#1F3A93', $type: 'color', $description: 'Main blue' });
  assert.deepEqual((r.doc!.core as any).color.sky.$extensions, { 'studio.tokens': { id: 'x' } }, 'other keys travel as they were');
  assert.deepEqual(r.warnings, ['3 tokens in the older Tokens Studio format (value and type) read as $value and $type']);
  const summary = summarizeTokensDoc(r.doc!);
  assert.equal(summary.tokenCount, 3);
  assert.equal(summary.colorCount, 2);
});

test('coerceTokensDoc: a DTCG doc is returned as is, and a group called value is not a token', () => {
  const json = { color: { value: { $value: '#000000', $type: 'color' }, type: { body: { $value: '#111111', $type: 'color' } } } };
  const r = coerceTokensDoc(json);
  assert.equal(r.doc, json, 'nothing matched, so the same object comes back');
  assert.deepEqual(r.warnings, []);
});

test('assembleTokenSetFiles: set files in the older format read as tokens too', () => {
  const r = assembleTokenSetFiles({ 'core.json': { color: { navy: { value: '#1F3A93', type: 'color' } } } });
  assert.deepEqual((r.doc!.core as any).color.navy, { $value: '#1F3A93', $type: 'color' });
  assert.deepEqual(r.warnings, ['1 token in the older Tokens Studio format (value and type) read as $value and $type']);
});

test('coerceTokensDoc: a token key spelled __proto__ stays an own key in the converted copy', () => {
  const json = JSON.parse('{"color":{"__proto__":{"value":"#abcdef","type":"color"},"b":{"value":"#000000","type":"color"}}}');
  const r = coerceTokensDoc(json);
  const color = (r.doc as any).color;
  assert.ok(Object.hasOwn(color, '__proto__'));
  assert.equal(Object.getPrototypeOf(color), Object.prototype, 'no prototype swap');
  assert.deepEqual(Object.getOwnPropertyDescriptor(color, '__proto__')!.value, { $value: '#abcdef', $type: 'color' });
});

test('assembleTokenSetFiles: reassembles set names (incl. "/" subdir names), lifts $themes/$metadata, warns on a stray non-json key', () => {
  const files: Record<string, unknown> = {
    'Foundations.json': { color: { brand: { $value: '#ff0000', $type: 'color' } } },
    'Color theme/Muted.json': { accent: { $value: '#00ff00', $type: 'color' } },
    '$themes.json': [{ name: 'Light', selectedTokenSets: { Foundations: 'enabled' } }],
    '$metadata.json': { tokenSetOrder: ['Foundations', 'Color theme/Muted'] },
    'readme.txt': 'not json',
  };
  const r = assembleTokenSetFiles(files);
  assert.equal(r.source, 'token-set-files');
  assert.ok(r.doc);
  assert.deepEqual(Object.keys(r.doc!).sort(), ['$metadata', '$themes', 'Color theme/Muted', 'Foundations']);
  assert.deepEqual(r.doc!['Color theme/Muted'], files['Color theme/Muted.json']);
  assert.deepEqual(r.doc!.$themes, files['$themes.json']);
  assert.deepEqual(r.doc!.$metadata, files['$metadata.json']);
  assert.equal(r.warnings.length, 1);
  assert.ok(r.warnings[0]!.includes('readme.txt'));
});

test('assembleTokenSetFiles: malformed $metadata/$themes bodies are warned + ignored, not fatal', () => {
  const r = assembleTokenSetFiles({
    'Foundations.json': { color: { $value: '#fff', $type: 'color' } },
    '$metadata.json': ['not', 'an', 'object'],
    '$themes.json': { not: 'an array' },
  });
  assert.ok(r.doc);
  assert.equal('$metadata' in r.doc!, false);
  assert.equal('$themes' in r.doc!, false);
  assert.equal(r.warnings.length, 2);
});

test('assembleTokenSetFiles: zero usable sets → doc null even if $themes/$metadata parsed', () => {
  const r = assembleTokenSetFiles({
    '$themes.json': [{ name: 'Light' }],
    '$metadata.json': { tokenSetOrder: [] },
  });
  assert.equal(r.doc, null);
  assert.ok(r.warnings.some(w => w.includes('no token set files')));
});

test('assembleTokenSetFiles: a non-object set body is skipped with a warning', () => {
  const r = assembleTokenSetFiles({
    'Foundations.json': { color: { $value: '#fff', $type: 'color' } },
    'Bad.json': 'not an object',
  });
  assert.ok(r.doc);
  assert.equal('Bad' in r.doc!, false);
  assert.ok(r.warnings.some(w => w.includes('Bad.json')));
});

test('assembleTokenSetFiles: an excessive loose-file fan-out refuses the whole import', () => {
  const files: Record<string, unknown> = Object.create(null);
  for (let i = 0; i <= BRAND_IMPORT_MAX_SET_FILES; i++) files[`set-${i}.json`] = {};
  const r = assembleTokenSetFiles(files);
  assert.equal(r.doc, null);
  assert.ok(r.warnings.some((warning) => warning.includes('files')));
});

// ── extractPenpotProject ─────────────────────────────────────────────────────

const enc = new TextEncoder();
const jsonBytes = (v: unknown) => enc.encode(JSON.stringify(v));

test('extractPenpotProject: manifest + files/<id>/tokens.json → doc extracted, no warnings', () => {
  const doc = { global: { color: { brand: { $value: '#123456', $type: 'color' } } } };
  const entries: Record<string, Uint8Array> = {
    'manifest.json': jsonBytes({ type: 'penpot/export-files', files: [{ id: 'abc', features: ['design-tokens/v1'] }] }),
    'files/abc/tokens.json': jsonBytes(doc),
  };
  const r = extractPenpotProject(entries);
  assert.equal(r.source, 'penpot-project');
  // {...r.doc}: the merge accumulator is deliberately null-prototype (a set
  // named "__proto__" must stay an own key) - compare content, not prototype.
  assert.deepEqual({ ...r.doc }, doc);
  assert.deepEqual(r.warnings, []);
});

test('extractPenpotProject: missing manifest falls back to a sorted files/*/tokens.json scan, with a warning', () => {
  const entries: Record<string, Uint8Array> = {
    'files/zzz/tokens.json': jsonBytes({ shared: { $value: 'from-zzz', $type: 'string' }, b: { $value: '2', $type: 'string' } }),
    'files/aaa/tokens.json': jsonBytes({ shared: { $value: 'from-aaa', $type: 'string' }, a: { $value: '1', $type: 'string' } }),
  };
  const r = extractPenpotProject(entries);
  assert.ok(r.doc);
  // Both files visited (disjoint keys merge) …
  assert.deepEqual(Object.keys(r.doc!).sort(), ['a', 'b', 'shared']);
  // … and the COLLIDING key pins the scan order: aaa sorts first, later zzz
  // wins. Reversing (or dropping) the sort would flip this to 'from-aaa'.
  assert.deepEqual(r.doc!.shared, { $value: 'from-zzz', $type: 'string' });
  assert.ok(r.warnings.some(w => w.includes('collides with an earlier file')));
  assert.ok(r.warnings.some(w => w.includes('manifest.json missing or unparseable')));
});

test('extractPenpotProject: an empty first $themes/[]-$metadata must not shadow a later file\'s real ones', () => {
  // Penpot writes `$themes: []` alongside real sets - presence isn't usefulness.
  const realThemes = [{ name: 'Light', group: 'Mode', selectedTokenSets: { Base: 'enabled' } }];
  const entries: Record<string, Uint8Array> = {
    'manifest.json': jsonBytes({ type: 'penpot/export-files', files: [{ id: 'first' }, { id: 'second' }] }),
    'files/first/tokens.json': jsonBytes({ $themes: [], $metadata: {}, Base: { color: { $value: '#123123', $type: 'color' } } }),
    'files/second/tokens.json': jsonBytes({ $themes: realThemes, $metadata: { tokenSetOrder: ['Base'] }, Extra: { x: { $value: '1', $type: 'string' } } }),
  };
  const r = extractPenpotProject(entries);
  assert.ok(r.doc);
  assert.deepEqual(r.doc!.$themes, realThemes);
  assert.deepEqual(r.doc!.$metadata, { tokenSetOrder: ['Base'] });
  assert.deepEqual(r.warnings, []); // adopting over an empty block is not a conflict
});

test('a set legitimately named "__proto__" survives both containers as an own key', () => {
  // JSON.parse creates "__proto__" as an own key; a plain-object accumulator
  // would swallow it via the prototype setter (and silently corrupt the doc).
  const body = { color: { $value: '#abcdef', $type: 'color' } };
  const fromFiles = assembleTokenSetFiles({ '__proto__.json': body, 'Real.json': body });
  assert.ok(fromFiles.doc);
  assert.ok(Object.hasOwn(fromFiles.doc!, '__proto__'), 'set "__proto__" kept as an own key (set-files)');
  assert.deepEqual(fromFiles.warnings, []);

  const entries: Record<string, Uint8Array> = {
    'manifest.json': jsonBytes({ type: 'penpot/export-files', files: [{ id: 'a' }, { id: 'b' }] }),
    'files/a/tokens.json': jsonBytes({ Real: body }),
    'files/b/tokens.json': enc.encode('{"__proto__": {"color": {"$value": "#abcdef", "$type": "color"}}}'),
  };
  const merged = extractPenpotProject(entries);
  assert.ok(merged.doc);
  assert.ok(Object.hasOwn(merged.doc!, '__proto__'), 'set "__proto__" kept as an own key (penpot merge)');
});

test('extractPenpotProject: two files colliding on a set key → later file wins + a warning', () => {
  const entries: Record<string, Uint8Array> = {
    'manifest.json': jsonBytes({
      type: 'penpot/export-files',
      files: [{ id: 'first' }, { id: 'second' }],
    }),
    'files/first/tokens.json': jsonBytes({ shared: { $value: '#111111', $type: 'color' } }),
    'files/second/tokens.json': jsonBytes({ shared: { $value: '#222222', $type: 'color' } }),
  };
  const r = extractPenpotProject(entries);
  assert.ok(r.doc);
  assert.deepEqual(r.doc!.shared, { $value: '#222222', $type: 'color' }); // later ("second") wins
  assert.ok(r.warnings.some(w => w.includes('collides with an earlier file')));
});

test('extractPenpotProject: zero tokens.json anywhere → doc null + warning', () => {
  const entries: Record<string, Uint8Array> = {
    'manifest.json': jsonBytes({ type: 'penpot/export-files', files: [{ id: 'abc' }] }),
    'files/abc/page.json': jsonBytes({ irrelevant: true }),
  };
  const r = extractPenpotProject(entries);
  assert.equal(r.doc, null);
  assert.ok(r.warnings.some(w => w.includes('no tokens.json found')));
});

test('extractPenpotProject: token-document fan-out and oversized parts fail closed', () => {
  const files = Array.from({ length: BRAND_IMPORT_MAX_TOKEN_DOCS + 1 }, (_, i) => ({ id: `f${i}` }));
  const entries: Record<string, Uint8Array | string> = {
    'manifest.json': jsonBytes({ type: 'penpot/export-files', files }),
  };
  for (const file of files) entries[`files/${file.id}/tokens.json`] = '{}';
  const fanOut = extractPenpotProject(entries);
  assert.equal(fanOut.doc, null);
  assert.ok(fanOut.warnings.some((warning) => warning.includes('token documents')));

  const oversized = extractPenpotProject({
    'manifest.json': jsonBytes({ type: 'penpot/export-files', files: [{ id: 'huge' }] }),
    'files/huge/tokens.json': ' '.repeat(BRAND_IMPORT_MAX_PART_CHARS + 1),
  });
  assert.equal(oversized.doc, null);
  assert.ok(oversized.warnings.some((warning) => warning.includes('JSON part exceeds')));
});

// ── summarizeTokensDoc ───────────────────────────────────────────────────────

test('summarizeTokensDoc: counts tokens + colors on a tiny doc with an alias', () => {
  const doc = {
    color: {
      brand: { $value: '#ff0000', $type: 'color' },
      accent: { $value: '#00ff00', $type: 'color' },
      link: { $value: '{color.brand}', $type: 'color' }, // alias resolves to a color too
    },
    spacing: { small: { $value: '4px', $type: 'dimension' } },
  };
  const s = summarizeTokensDoc(doc);
  assert.equal(s.tokenCount, 4);
  assert.equal(s.colorCount, 3);
  assert.deepEqual(s.sets, []); // no $themes → implicit single set, sets stays []
  assert.deepEqual(s.themes, []);
});

// ── cross-container equivalence against real Penpot export materials ────────

test('cross-container equivalence: all available real sources agree', { skip: SKIP_MATERIALS }, async () => {
  const results: { label: string; r: ReturnType<typeof coerceTokensDoc> }[] = [];

  // 1. Monolithic tokens.json
  const monoPath = join(MATERIALS_DIR, 'tokens.json');
  if (existsSync(monoPath)) {
    const json = JSON.parse(readFileSync(monoPath, 'utf8'));
    results.push({ label: 'tokens.json', r: coerceTokensDoc(json) });
  }

  // 2. One-file-per-set directory
  const multiDir = join(MATERIALS_DIR, 'tokens-multiple-files');
  if (existsSync(multiDir)) {
    const files: Record<string, unknown> = {};
    const walk = (dir: string, prefix: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full, rel);
        else if (entry.name.endsWith('.json')) files[rel] = JSON.parse(readFileSync(full, 'utf8'));
      }
    };
    walk(multiDir, '');
    results.push({ label: 'tokens-multiple-files', r: assembleTokenSetFiles(files) });
  }

  // 3. .penpot project zip (fflate unzipSync)
  const penpotPath = join(MATERIALS_DIR, 'TokensPenpotProject.penpot');
  if (existsSync(penpotPath)) {
    let unzipSync: typeof import('fflate').unzipSync;
    try {
      ({ unzipSync } = await import('fflate'));
    } catch (e) {
      assert.fail(`fflate import failed (expected to be hoisted to root node_modules): ${e}`);
    }
    const bytes = readFileSync(penpotPath);
    const entries = unzipSync(new Uint8Array(bytes));
    results.push({ label: 'TokensPenpotProject.penpot', r: extractPenpotProject(entries) });
  }

  assert.ok(results.length >= 2, 'expected at least two real-material sources to be present');

  for (const { label, r } of results) {
    assert.ok(r.doc, `${label}: doc should not be null`);
    assert.deepEqual(r.warnings, [], `${label}: expected no warnings, got ${JSON.stringify(r.warnings)}`);
  }

  const setKeySets = results.map(({ label, r }) => ({
    label,
    keys: Object.keys(r.doc as Record<string, unknown>).filter(k => !k.startsWith('$')).sort(),
  }));
  const first = setKeySets[0]!;
  for (const other of setKeySets.slice(1)) {
    assert.deepEqual(other.keys, first.keys, `${other.label} set-name keys should match ${first.label}'s`);
  }

  const summaries = results.map(({ label, r }) => ({ label, s: summarizeTokensDoc(r.doc) }));
  const firstSummary = summaries[0]!;
  assert.ok(firstSummary.s.colorCount > 0, 'expected at least one color token in the real materials');
  for (const other of summaries.slice(1)) {
    assert.equal(other.s.tokenCount, firstSummary.s.tokenCount, `${other.label} tokenCount should match ${firstSummary.label}'s`);
    assert.equal(other.s.colorCount, firstSummary.s.colorCount, `${other.label} colorCount should match ${firstSummary.label}'s`);
  }
});

// ── scanPenpotAppliedTokens ─────────────────────────────────────────────────
// Synthetic archives shaped like a binfile-v3 export. The keynote fixture
// carries no appliedTokens at all, so every positive assertion here is written
// against the serialized shape Penpot's encoder produces (camelCase keys, a
// flat attribute → token-name map on the shape); the kebab/":key" spellings are
// accepted for the same tolerance reason scanPenpotUsage's pv() accepts them.

const pageEntry = (shape: unknown) => jsonBytes(shape);

function appliedArchive(shapes: Record<string, unknown>): Record<string, Uint8Array> {
  const entries: Record<string, Uint8Array> = {
    'manifest.json': jsonBytes({ type: 'penpot/export-files', files: [{ id: 'f1' }] }),
  };
  for (const [id, shape] of Object.entries(shapes)) entries[`files/f1/pages/p1/${id}.json`] = pageEntry(shape);
  return entries;
}

test('scanPenpotAppliedTokens: fills, text fills, strokes, type and geometry tally per token', () => {
  const rows = scanPenpotAppliedTokens(appliedArchive({
    a: { type: 'rect', appliedTokens: { fill: 'brand.primary', r1: 'radius.md' } },
    b: { type: 'rect', appliedTokens: { fill: 'brand.primary', strokeColor: 'brand.accent' } },
    c: { type: 'text', appliedTokens: { fill: 'brand.ink', typography: 'type.body' } },
    d: { type: 'rect', appliedTokens: { shadow: 'brand.accent', rowGap: 'space.sm' } },
  }));
  const by = new Map(rows.map(r => [r.name, r]));
  assert.deepEqual(by.get('brand.primary'), { name: 'brand.primary', fills: 2, strokes: 0, text: 0, type: 0, geometry: 0, total: 2 });
  assert.deepEqual(by.get('brand.accent'), { name: 'brand.accent', fills: 0, strokes: 2, text: 0, type: 0, geometry: 0, total: 2 });
  // A fill on a TEXT shape is the text signal, never the surface signal.
  assert.deepEqual(by.get('brand.ink'), { name: 'brand.ink', fills: 0, strokes: 0, text: 1, type: 0, geometry: 0, total: 1 });
  assert.deepEqual(by.get('type.body'), { name: 'type.body', fills: 0, strokes: 0, text: 0, type: 1, geometry: 0, total: 1 });
  assert.deepEqual(by.get('radius.md'), { name: 'radius.md', fills: 0, strokes: 0, text: 0, type: 0, geometry: 1, total: 1 });
  assert.deepEqual(by.get('space.sm'), { name: 'space.sm', fills: 0, strokes: 0, text: 0, type: 0, geometry: 1, total: 1 });
});

test('scanPenpotAppliedTokens: rows sort by total desc, then name asc', () => {
  const rows = scanPenpotAppliedTokens(appliedArchive({
    a: { type: 'rect', appliedTokens: { fill: 'zeta' } },
    b: { type: 'rect', appliedTokens: { fill: 'alpha' } },
    c: { type: 'rect', appliedTokens: { fill: 'heavy' } },
    d: { type: 'rect', appliedTokens: { fill: 'heavy' } },
  }));
  assert.deepEqual(rows.map(r => r.name), ['heavy', 'alpha', 'zeta']);
});

test('scanPenpotAppliedTokens: camelCase, kebab and ":key" attribute spellings all count', () => {
  const rows = scanPenpotAppliedTokens(appliedArchive({
    a: { type: 'rect', appliedTokens: { strokeColor: 'brand.line' } },
    b: { type: 'rect', 'applied-tokens': { 'stroke-color': 'brand.line' } },
    c: { type: 'rect', ':applied-tokens': { ':stroke-color': 'brand.line' } },
  }));
  assert.equal(rows.length, 1);
  assert.equal(rows[0]!.strokes, 3);
});

test('scanPenpotAppliedTokens: hidden shapes are counted, like the paint census', () => {
  const rows = scanPenpotAppliedTokens(appliedArchive({
    a: { type: 'rect', hidden: true, appliedTokens: { fill: 'brand.primary' } },
  }));
  assert.equal(rows[0]!.fills, 1);
});

test('scanPenpotAppliedTokens: malformed, absent and unmodelled entries are skipped, never fatal', () => {
  const entries = appliedArchive({
    a: { type: 'rect' },                                              // no appliedTokens
    b: { type: 'rect', appliedTokens: 'not-a-map' },
    c: { type: 'rect', appliedTokens: { fill: 42, strokeColor: '' } }, // non-string / empty names
    d: { type: 'rect', appliedTokens: { somethingNew: 'future.token' } }, // attribute we don't model
  });
  entries['files/f1/pages/p1/e.json'] = enc.encode('{ not json');
  assert.deepEqual(scanPenpotAppliedTokens(entries), []);
  assert.deepEqual(scanPenpotAppliedTokens({}), []);
});

test('scanPenpotAppliedTokens: dotted and "__proto__" token names land as plain rows', () => {
  // Token names come straight out of the file, so the accumulator is a Map - 
  // an object literal would swallow "__proto__" through the prototype setter.
  const rows = scanPenpotAppliedTokens(appliedArchive({
    a: { type: 'rect', appliedTokens: { fill: 'a.deep.dotted.path' } },
    b: { type: 'rect', appliedTokens: { fill: '__proto__' } },
    c: { type: 'rect', appliedTokens: { fill: 'constructor' } },
  }));
  assert.deepEqual(rows.map(r => r.name).sort(), ['__proto__', 'a.deep.dotted.path', 'constructor']);
  for (const r of rows) assert.equal(r.fills, 1);
});

test('scanPenpotAppliedTokens: a manifest-less archive still finds page shapes', () => {
  const rows = scanPenpotAppliedTokens({
    'files/f1/pages/p1/a.json': jsonBytes({ type: 'rect', appliedTokens: { fill: 'brand.primary' } }),
  });
  assert.equal(rows.length, 1);
});

test('untyped value leaves read only when the entire file has no $value', () => {
  const source = JSON.parse(readFileSync(new URL('./fixtures/tokens/harbour-style-dictionary.json', import.meta.url), 'utf8')) as Record<string, unknown>;
  const before = JSON.stringify(source);
  const read = coerceTokensDoc(source);
  assert.equal(summarizeTokensDoc(read.doc).colorCount, 3);
  assert.equal(createTokenSet(read.doc).resolve('color.brand.primary'), '#29475b');
  assert.equal(JSON.stringify(source), before);
  for (const foreign of [{ nested: { $value: 1 } }, [{ $value: 1 }]]) {
    const mixed = { ...source, $extensions: { foreign } };
    assert.equal(summarizeTokensDoc(coerceTokensDoc(mixed).doc).tokenCount, 0);
  }
  const mixed = { ...source, old: { value: '#29475b', type: 'color' }, new: { $value: '#edf3f1', $type: 'color' } };
  assert.equal(summarizeTokensDoc(coerceTokensDoc(mixed).doc).colorCount, 2);
});

test('flat named lists read dot and slash paths and refuse every malformed list', () => {
  const source: unknown = JSON.parse(readFileSync(new URL('./fixtures/tokens/harbour-flat.json', import.meta.url), 'utf8'));
  const before = JSON.stringify(source);
  const set = createTokenSet(coerceTokensDoc(source).doc);
  assert.equal(set.size, 3);
  assert.equal(set.resolve('color.brand.paper'), '#edf3f1');
  assert.equal(JSON.stringify(source), before);
  for (const input of [[], [1], [{ name: 'a', value: 1 }], [{ name: 'a', type: 'number' }],
    [{ name: 'a..b', value: 1, type: 'number' }],
    [{ name: 'a', value: 1, type: 'number' }, { name: 'a.b', value: 2, type: 'number' }],
    [{ name: 'a.b', value: 1, type: 'number' }, { name: 'a/b', value: 2, type: 'number' }],
  ]) assert.equal(coerceTokensDoc(input).doc, null);
  const hostile = coerceTokensDoc([{ name: '__proto__.safe', value: 1, type: 'number' }]);
  assert.equal(createTokenSet(hostile.doc).resolve('__proto__.safe'), 1);
  assert.equal(({} as Record<string, unknown>).safe, undefined);
});


test('untyped leaves preserve inherited types and do not swallow a group called value', () => {
  const doc = coerceTokensDoc({ value: { deep: { ink: { value: '#29475b' } } }, dimensions: { $type: 'dimension', gap: { value: 8 } } }).doc;
  assert.equal(createTokenSet(doc).resolve('value.deep.ink'), '#29475b');
  assert.equal(createTokenSet(doc).get('dimensions.gap')?.type, 'dimension');
});
