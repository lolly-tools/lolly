// SPDX-License-Identifier: MPL-2.0
/** views/tool-session-snapshot.ts - what a template keeps from a saved document (plans/226). */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TEMPLATE_DROPPED_KEYS, awaitsEmojiPins, carriedEmojiPins, savedPartnerKit, snapshotSession, templateValuesFromSnapshot } from './tool-session-snapshot.ts';
import { emojiParams } from '../../../../engine/src/emoji-style.ts';
import { buildInputModel, tokenRestoreRefsOf } from '../../../../engine/src/inputs.ts';

test('a saved custom value carries its restore link into a reopened document and template', () => {
  const spec = { inputs: [{ id: 'gap', type: 'number' as const, default: 10 }] };
  const model = buildInputModel(spec, { initial: { gap: 17, __tokenLinks: { gap: '{rhythm.gap}' } } });
  const snap = snapshotSession(null, { id: 'example', version: '1.0.0' } as never, { getModel: () => model } as never, {}, () => '', () => '');
  assert.equal(snap.gap, 17);
  assert.deepEqual(snap.__tokenLinks, { gap: '{rhythm.gap}' });
  const template = templateValuesFromSnapshot(snap, spec);
  assert.deepEqual(tokenRestoreRefsOf(buildInputModel(spec, { initial: template as never })), { gap: '{rhythm.gap}' });
});

const manifest = { inputs: [{ id: 'url', type: 'text' }, { id: 'photo', type: 'asset' }, { id: 'source', type: 'file' }] };

test('templateValuesFromSnapshot: drops document identity + file inputs, keeps export settings and refs', () => {
  const snap = {
    url: 'https://suse.com', photo: { id: 'user/img/1' }, source: { name: 'a.pdf', bytes: 3 },
    __label: 'Q3 poster', __toolId: 'qr-code', __toolVersion: '1.2.0', __export_filename: 'Q3 poster',
    __export_format: 'svg', __export_width: '210', __export_height: '297', __export_unit: 'mm', __export_dpi: '300',
    __design_state: { zoom: 1 }, gone: undefined,
  };
  assert.deepEqual(templateValuesFromSnapshot(snap, manifest), {
    url: 'https://suse.com', photo: { id: 'user/img/1' },
    __export_format: 'svg', __export_width: '210', __export_height: '297', __export_unit: 'mm', __export_dpi: '300',
    __design_state: { zoom: 1 },
  });
});

test('templateValuesFromSnapshot: tolerates a manifest with no inputs', () => {
  assert.deepEqual(templateValuesFromSnapshot({ a: 1, __label: 'x' }, {}), { a: 1 });
  assert.deepEqual([...TEMPLATE_DROPPED_KEYS].sort(), ['__export_filename', '__label', '__partnerKit', '__toolId', '__toolVersion']);
});

// ── Emoji artwork pins while the Emoji section is still loading (plan 277 P4, phase 0 finding 1)

const style = {
  schemaVersion: 1 as const,
  primary: { id: 'community/emoji/twemoji', pin: { version: '17.0.3' }, checksum: 'sha256:abc' },
  fallbacks: [],
  metricsPolicy: 'inline-em-v1' as const,
  treatment: { mode: 'original' as const, strengthBps: 0 as const },
};
const pin = { source: 'user', id: 'user/emoji/abc', type: 'data', format: 'json', pin: { version: 'abc', format: 'json' } };

test('carriedEmojiPins: a reopened record keeps its pins until the runtime has resolved its own for the same style', () => {
  const stamp = emojiParams(style);
  // History stores canonical JSON, so the stamp comes back with its keys sorted.
  const opened = { __emoji: { emojistyle: stamp.emojistyle, emojifx: stamp.emojifx, emoji: stamp.emoji }, __emojiAssets: [pin] };
  assert.deepEqual(carriedEmojiPins({ style, assets: [] }, opened), { __emojiAssets: [pin] });
  assert.deepEqual(carriedEmojiPins({ style, assets: [pin] }, opened), {}, 'the runtime has its own pins');
  assert.deepEqual(carriedEmojiPins({ style: null, assets: [] }, opened), {}, 'no set chosen');
  assert.deepEqual(carriedEmojiPins({ style: { ...style, primary: { ...style.primary, pin: { version: '18.0.0' } } }, assets: [] }, opened), {}, 'another style names other artwork');
  assert.deepEqual(carriedEmojiPins({ style, assets: [] }, { ...opened, __emojiAssets: [] }), {}, 'nothing stored to carry');
  assert.deepEqual(carriedEmojiPins(undefined, opened), {});
});

test('awaitsEmojiPins: a chosen set with no pins yet, and nothing else', () => {
  assert.equal(awaitsEmojiPins({ __emoji: { emoji: 'community/emoji/twemoji@17.0.3', emojifx: 'original' }, __emojiAssets: [] }), true);
  assert.equal(awaitsEmojiPins({ __emoji: { emoji: 'community/emoji/twemoji@17.0.3', emojifx: 'original' }, __emojiAssets: [pin] }), false);
  assert.equal(awaitsEmojiPins({ __emoji: { emoji: 'none', emojifx: '' }, __emojiAssets: [] }), false);
  assert.equal(awaitsEmojiPins({}), false);
});

test('snapshotSession: sessionMeta can carry pins and name a document with no export name', () => {
  const runtime = { getModel: () => [{ id: 'body', value: 'Hello' }], emoji: { style, assets: [] }, outputLicence: () => null };
  const snap = snapshotSession(null, { id: 'text-helper', version: '1.0.0' } as never, runtime as never,
    { sessionMeta: () => ({ __emojiAssets: [pin], __label: 'notes.md' }) }, () => '', () => '');
  assert.deepEqual(snap.__emojiAssets, [pin]);
  assert.equal(snap.__label, 'notes.md');
  assert.equal(snap.body, 'Hello');
  const unnamed = snapshotSession(null, { id: 'qr-code', version: '1.0.0' } as never, runtime as never, {}, () => '', () => '');
  assert.equal(unnamed.__label, undefined, 'no name leaves the existing auto-label alone');
  assert.deepEqual(unnamed.__emojiAssets, []);
});

test('snapshotSession: a partner kit attachment is saved as __partnerKit, and nothing is saved without one', () => {
  const spec = { inputs: [{ id: 'gap', type: 'number' as const, default: 10 }] };
  const model = buildInputModel(spec, { initial: { gap: 12 } });
  const runtime = { getModel: () => model } as never;
  const plain = snapshotSession(null, { id: 'example', version: '1.0.0' } as never, runtime, {}, () => '', () => '');
  assert.equal('__partnerKit' in plain, false, 'a piece with no kit keeps the keys it always had');
  const kit = { id: 'inst/5b2e', revision: 2 };
  const attached = snapshotSession(null, { id: 'example', version: '1.0.0' } as never, runtime, {}, () => '', () => '', { partnerKit: kit });
  assert.deepEqual(attached.__partnerKit, kit);
  assert.deepEqual(savedPartnerKit(attached), kit, 'the saved attachment reads back');
  const junk = snapshotSession(null, { id: 'example', version: '1.0.0' } as never, runtime, {}, () => '', () => '', { partnerKit: { id: 'inst/../x', revision: 2 } });
  assert.equal('__partnerKit' in junk, false, 'an attachment that does not read is not saved');
  assert.equal(savedPartnerKit({ __partnerKit: { id: 'inst/x', revision: 0 } }), null);
  assert.equal(savedPartnerKit(null), null);
  assert.equal(templateValuesFromSnapshot(attached, spec).__partnerKit, undefined, 'a template never carries a kit');
});

test('a template copy never lets a saved partner kit in through the prototype', () => {
  // Review regression (plans/82 M8): this exact record returned inst/x@2 before the fix.
  const crafted = JSON.parse('{"__proto__":{"__partnerKit":{"id":"inst/x","revision":2}}}');
  const template = templateValuesFromSnapshot(crafted, {});
  assert.equal(savedPartnerKit(template), null);
  assert.equal(Object.getPrototypeOf(template), Object.prototype, 'the copy is an ordinary object, as callers expect');
  assert.equal('__partnerKit' in template, false, 'the crafted prototype never became the copy\'s');
  assert.equal(Object.hasOwn(template, '__proto__'), false);
  // An inherited attachment is never read, even on a record built some other way.
  assert.equal(savedPartnerKit(Object.create({ __partnerKit: { id: 'inst/x', revision: 2 } })), null);
  assert.equal(savedPartnerKit({ __partnerKit: Object.create({ id: 'inst/x', revision: 2 }) }), null);
});

test('a template copy keeps inputs called constructor or prototype', () => {
  // Third review regression (plans/82 M8): the pass-two copy dropped both values.
  const spec = { inputs: [{ id: 'constructor', type: 'text' }, { id: 'prototype', type: 'text' }, { id: 'gap', type: 'number' }] };
  const template = templateValuesFromSnapshot({ constructor: 'Builder', prototype: 'Alpha', gap: 3, __label: 'Mine' }, spec);
  assert.deepEqual({ ...template }, { constructor: 'Builder', prototype: 'Alpha', gap: 3 });
  assert.equal(Object.getPrototypeOf(template), Object.prototype);
  assert.equal(Object.hasOwn(template, 'constructor'), true);
  assert.deepEqual(JSON.parse(JSON.stringify(template)), { constructor: 'Builder', prototype: 'Alpha', gap: 3 }, 'the copy saves as an ordinary record');
});


test('a communication kind survives a session snapshot and a template copy', async () => {
  const { savedCommunication } = await import('../../../../engine/src/communications.ts');
  const spec = { inputs: [{ id: 'gap', type: 'number' as const, default: 10 }] };
  const runtime = { getModel: () => buildInputModel(spec), communication: 'service-notice' } as never;
  const snap = snapshotSession(null, { id: 'notice', version: '1.0.0' } as never, runtime, {}, () => '', () => '');
  assert.equal(snap.__communication, 'service-notice');
  assert.equal(savedCommunication(snap), 'service-notice');
  assert.equal(savedCommunication(templateValuesFromSnapshot(snap, spec)), 'service-notice');
  assert.equal(savedCommunication(Object.create({ __communication: 'service-notice' })), null);
  assert.equal(savedCommunication({ __communication: 7 }), null);
  const plain = snapshotSession(null, { id: 'notice', version: '1.0.0' } as never, { getModel: () => buildInputModel(spec) } as never, {}, () => '', () => '');
  assert.equal('__communication' in plain, false);
});
