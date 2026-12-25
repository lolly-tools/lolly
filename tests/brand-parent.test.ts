// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveBrandTokens } from '../engine/src/brand-derive.ts';
import { withDesignSystemIdentity, readDesignSystemIdentity } from '../engine/src/design-system.ts';
import { readVersionIndex, withVersionIndex } from '../engine/src/design-version.ts';
import { SHARED_FOUNDATIONS, parentUpdate, parentView } from '../engine/src/brand-parent.ts';

type Rec = Record<string, any>;
const system = (id: string, primary = '#c8102e'): Rec => {
  const doc = deriveBrandTokens({ primary, name: id }) as Rec;
  doc.base.font = { brand: { $type: 'fontFamily', $value: 'Inter' } };
  doc.base.shape = { radius: { $type: 'dimension', $value: '8px' } };
  return withDesignSystemIdentity(doc, { id, label: id }) as Rec;
};
const copyOf = (doc: Rec, id: string): Rec => withDesignSystemIdentity(structuredClone(doc), { id, label: id }) as Rec;

test('a copy of an unchanged parent is current, whatever the two are called', () => {
  const parent = system('group');
  const result = parentUpdate({ base: parentView(parent), local: copyOf(parent, 'retail'), parent });
  assert.equal(result.state, 'current');
  assert.equal(result.changes, 0);
});

test('a parent change reaches the copy, which keeps its own name, versions and description', () => {
  const before = system('group');
  let local = copyOf(before, 'retail');
  local.$description = 'Retail';
  local = withVersionIndex(local, { versions: [{ slug: 'spring', label: 'Spring', publishedAt: '2026-12-01T00:00:00.000Z' } as never], active: null }) as Rec;
  const parent = structuredClone(before);
  parent.base.font.brand.$value = 'Outfit';
  parent.base.motion = { enter: { $type: 'duration', $value: '200ms' } };
  const result = parentUpdate({ base: parentView(before), local, parent });
  assert.equal(result.state, 'ready');
  assert.equal(result.changes, 2);
  assert.equal((result.document as Rec).base.font.brand.$value, 'Outfit');
  assert.equal(readDesignSystemIdentity(result.document)?.id, 'retail');
  assert.equal(readVersionIndex(result.document).versions[0]?.slug, 'spring');
  assert.equal((result.document as Rec).$description, 'Retail');
  const again = parentUpdate({ base: result.base, local: result.document, parent });
  assert.equal(again.state, 'current', 'taken once, it does not come back');
});

test('a value the copy changed itself stays, is reported once, and does not block the rest', () => {
  const before = system('group');
  const local = copyOf(before, 'retail');
  local.base.font.brand.$value = 'Georgia';
  const parent = structuredClone(before);
  parent.base.font.brand.$value = 'Outfit';
  parent.base.shape.radius.$value = '12px';
  const result = parentUpdate({ base: parentView(before), local, parent });
  assert.equal(result.state, 'kept');
  assert.deepEqual(result.conflicts.map(c => c.location), ['/base/font/brand']);
  assert.equal((result.document as Rec).base.font.brand.$value, 'Georgia');
  assert.equal((result.document as Rec).base.shape.radius.$value, '12px');
  assert.equal(parentUpdate({ base: result.base, local: result.document, parent }).state, 'current');
});

test('a value only the copy changed is not a change from the parent', () => {
  const parent = system('group');
  const local = copyOf(parent, 'retail');
  local.light.color.semantic.primary = { $value: '#0b6e4f' };
  assert.equal(parentUpdate({ base: parentView(parent), local, parent }).state, 'current');
});

test('following the foundations alone leaves colours to the brand', () => {
  const before = system('group');
  const local = copyOf(before, 'retail');
  const parent = system('group', '#1d4ed8');
  parent.base.font.brand.$value = 'Outfit';
  const result = parentUpdate({ base: parentView(before), local, parent, follow: SHARED_FOUNDATIONS });
  assert.equal(result.state, 'ready');
  assert.equal(result.changes, 1);
  assert.deepEqual((result.document as Rec).base.color, local.base.color);
  assert.deepEqual((result.document as Rec).light, local.light);
  assert.equal(parentUpdate({ base: result.base, local: result.document, parent, follow: SHARED_FOUNDATIONS }).state, 'current');
});

test('a group the parent adds or removes follows, in a document with no sets too', () => {
  const before: Rec = { color: { ink: { $value: '#111' } }, space: { s: { $value: '4px' }, m: { $value: '8px' } } };
  const parent: Rec = { color: { ink: { $value: '#222' } }, grid: { columns: { $value: 12 } } };
  const all = parentUpdate({ base: before, local: before, parent });
  assert.deepEqual(all.document, parent);
  assert.equal(all.changes, 4);
  const some = parentUpdate({ base: before, local: before, parent, follow: ['grid', 'space'] });
  assert.deepEqual(some.document, { color: before.color, grid: parent.grid });
});
