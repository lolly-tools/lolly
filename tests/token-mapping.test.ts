// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { proposeColourRoles, proposeFontsFromTokens, proposeTokenMode } from '../engine/src/brand-propose.ts';
import { applyTokenMapping, proposeTokenMapping, readTokenMapping } from '../engine/src/token-mapping.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { modeAxis, readTokenAxes } from '../engine/src/token-axes.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';

const fixture = (): Record<string, unknown> => JSON.parse(readFileSync(new URL('./fixtures/tokens/harbour-mapping.json', import.meta.url), 'utf8'));

test('a numbered role group offers the most aliased step; the source stays untouched', () => {
  const doc = fixture();
  const before = structuredClone(doc);
  const rows = proposeColourRoles(doc).rows;
  assert.deepEqual(rows.find(row => row.id === 'accent')?.path, 'color.accent.600');
  assert.equal(rows.find(row => row.id === 'accent')?.reads, 'secondary');
  assert.deepEqual(rows.find(row => row.id === 'paper')?.colours, [
    { mode: 'day', hex: '#f8f5f1' }, { mode: 'night', hex: '#192937' },
  ]);
  assert.deepEqual(doc, before);
});

test('steps with no alias evidence stay unassigned; a literal role keeps precedence', () => {
  const steps = { color: { $type: 'color', accent: { 100: { $value: '#ede5f6' }, 600: { $value: '#8463b2' } } } };
  assert.deepEqual(proposeColourRoles(steps).rows, []);
  const tied = { ...steps, uses: { a: { $type: 'color', $value: '{color.accent.100}' }, b: { $type: 'color', $value: '{color.accent.600}' } } };
  assert.equal(proposeColourRoles(tied).rows[0]?.path, 'color.accent.100');
  const literal = { ...tied, brand: { accent: { $type: 'color', $value: '#38244d' } } };
  assert.deepEqual(proposeColourRoles(literal).rows.map(row => row.path), ['brand.accent']);
});

test('only one unannotated Light/Dark group is offered; annotations win', () => {
  const doc = fixture();
  assert.equal(proposeTokenMode(doc), 'Color mode');
  assert.equal(modeAxis(readTokenAxes(doc).axes), null);
  const declared = { ...doc, $extensions: { [TOKEN_EXT]: { themeAxes: { 'Color mode': { kind: 'medium' } } } } };
  assert.equal(proposeTokenMode(declared), null);
  const themes = doc.$themes as Record<string, unknown>[];
  assert.equal(proposeTokenMode({ ...doc, $themes: [...themes, ...themes.map(theme => ({ ...theme, group: 'Other' }))] }), null);
  assert.equal(proposeTokenMode({ ...doc, $themes: themes.map(theme => ({ ...theme, name: 'Print' })) }), null);
});

test('fontFamilies proposals use existing ranking and keep stacks through aliases', () => {
  const doc = fixture();
  assert.equal(proposeFontsFromTokens(doc, []).brand, 'Harbour Sans');
  const mapping = proposeTokenMapping(doc);
  assert.deepEqual(mapping.fonts, { brand: 'type.body', display: 'type.body' });
  const edit = applyTokenMapping(doc, mapping);
  assert.ok(edit.ok, JSON.stringify(edit));
  const set = createTokenSet(edit.doc);
  assert.deepEqual(set.resolve('font.brand'), ['Harbour Sans', 'sans-serif']);
  assert.deepEqual(set.resolve('font.display'), ['Harbour Sans', 'sans-serif']);
  assert.deepEqual(proposeTokenMapping(edit.doc).fonts, { brand: null, display: null });
});

test('an edited mapping preserves per-look colours and maps all seven slots', () => {
  const doc = fixture();
  const mapping = proposeTokenMapping(doc);
  mapping.fonts.display = 'type.heading';
  mapping.colourRoles.find(row => row.id === 'main')!.label = 'Harbour lead';
  const edit = applyTokenMapping(doc, mapping);
  assert.ok(edit.ok, JSON.stringify(edit));
  assert.equal(modeAxis(readTokenAxes(edit.doc).axes)?.group, 'Color mode');
  for (const look of ['day', 'night']) {
    const set = createTokenSet(edit.doc, { selection: { 'Color mode': look } });
    assert.equal(set.resolve('color.semantic.on-primary'), 'oklch(100% 0 0)');
    for (const slot of ['primary', 'secondary', 'surface', 'text', 'muted', 'edge']) {
      assert.match(String(set.resolve(`color.semantic.${slot}`)), /^#[\da-f]{6}$/i, `${look}/${slot}`);
    }
    assert.equal(set.resolve('color.semantic.secondary'), '#8463b2');
    assert.equal(set.resolve('color.semantic.surface'), look === 'day' ? '#f8f5f1' : '#192937');
    assert.equal(set.resolve('font.display'), 'Harbour Display');
  }
  assert.deepEqual(doc, fixture());
});

test('stepped groups respect existing slots and excluded colour groups', () => {
  for (const [word, slot] of [['primary', 'primary'], ['main', 'primary'], ['accent', 'secondary']] as const) {
    const doc = {
      color: { $type: 'color', [word]: { 600: { $value: '#8463b2' } }, semantic: { [slot]: { $value: '#29475b' } } },
      use: { $type: 'color', $value: `{color.${word}.600}` },
    };
    assert.deepEqual(proposeColourRoles(doc).rows, [], word);
  }
  for (const group of ['semantic', 'colourway', 'chrome', 'ramp', 'role', 'spectrum']) {
    const doc = {
      color: { $type: 'color', [group]: { neutral: { 2: { $value: '#586976' } } } },
      use: { $type: 'color', $value: `{color.${group}.neutral.2}` },
    };
    assert.deepEqual(proposeColourRoles(doc).rows, [], group);
  }
});

test('a disabled mapping is a no-op and invalid edits cannot partially apply', () => {
  const doc = fixture();
  const off = proposeTokenMapping(doc);
  off.colourRoles.forEach(row => { row.keep = false; });
  off.mode = null;
  off.fonts = { brand: null, display: null };
  const edit = applyTokenMapping(doc, off);
  assert.ok(edit.ok);
  assert.equal(edit.changed, false);
  assert.deepEqual(edit.doc, doc);
  for (const invalid of [
    { ...off, fonts: { brand: 'missing', display: null } },
    { ...off, mode: 'missing' },
    { ...off, colourRoles: [{ ...off.colourRoles[0], id: '__proto__' }] },
    { ...off, colourRoles: [{ ...off.colourRoles[0], keep: true, path: 'missing' }] },
    { ...off, colourRoles: [{ ...off.colourRoles[0], reads: 'invented' }] },
  ]) assert.equal(applyTokenMapping(doc, invalid).ok, false);
  assert.throws(() => readTokenMapping({}), /Invalid token mapping/);
  assert.deepEqual(doc, fixture());
});
