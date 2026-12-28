// SPDX-License-Identifier: MPL-2.0
import { collabHistoryStamp, collabHistoryValue } from '../shells/web/src/lib/collab-undo.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { buildInputModel, updateInput, type InputValue } from '../engine/src/inputs.ts';
import { createEditorWindows, type WindowMessage } from '../shells/tauri-mobile/bridge-overrides/editor-sync.ts';
import type { EditorWindows, LocalEditor } from '../shells/web/src/lib/editor-windows.ts';

function device() {
  const listeners = new Map<string, (message: WindowMessage) => void>();
  const sent: { to?: string; message: WindowMessage }[] = [];
  function scene(label: string) {
    const visit = { scope: 'local' as string | null, resume: () => {}, paused: false };
    const windows = createEditorWindows({
      label, scope: () => visit.scope,
      listen(receive) { listeners.set(label, message => { if (!visit.paused) receive(message); }); },
      onResume(fn) { visit.resume = fn; },
      send(message, to) {
        sent.push({ to, message });
        for (const [other, receive] of listeners) {
          if (other !== label && (!to || to === other)) queueMicrotask(() => receive(structuredClone(message)));
        }
      },
    });
    return { windows, visit };
  }
  return { scene, sent };
}

function open(windows: EditorWindows, slot: string | null = 'design:123', version = '1') {
  const page = { slot, writable: true, applied: 0, resolves: 0, locked: '' };
  let model = buildInputModel({ inputs: [
    { id: 'title', type: 'text', default: 'initial' }, { id: 'subtitle', type: 'text', default: '' },
    { id: 'photo', type: 'asset' }, { id: 'original', type: 'file' },
    { id: 'clips', type: 'blocks' }, { id: 'boxes', type: 'blocks' },
  ] });
  const runtime: LocalEditor['runtime'] = {
    getModel: () => model,
    async applyPatch(values, options) {
      for (const [id, value] of Object.entries(values)) model = updateInput(model, id, value as InputValue, options);
    },
    async resolveRefs() { page.resolves++; },
  };
  const link = windows.mount({
    runtime, tool: 'design', version, slot: () => page.slot, writable: () => page.writable,
    allows: id => page.locked !== id, excluded: ['original', 'clips.video'], applied: () => { page.applied++; },
  });
  return {
    page, runtime, link,
    write(id: string, value: InputValue) {
      model = model.map(item => item.id === id ? { ...item, value } : item);
      link.changed();
    },
    read(id: string) { return model.find(item => item.id === id)?.value; },
  };
}

test('first save joins one slot, late join catches up, both directions converge without echo', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { scene, sent } = device();
  const first = scene('main');
  const second = scene('ios-editor-b');
  const a = open(first.windows, null);
  const b = open(second.windows, null);
  await settle();
  a.write('title', 'private');
  assert.equal(sent.length, 0);
  a.page.slot = 'design:123';
  first.windows.saved(a.runtime);
  a.write('title', 'changed after save');
  await settle();
  assert.equal(b.read('title'), 'initial');
  b.link.dispose();
  const other = open(second.windows);
  await settle();
  assert.equal(other.read('title'), 'changed after save');
  other.write('subtitle', 'independent');
  a.write('title', 'one');
  a.write('title', 'two');
  t.mock.timers.tick(80);
  await settle();
  assert.equal(a.read('subtitle'), 'independent');
  assert.equal(other.read('title'), 'two');
  const count = sent.length;
  t.mock.timers.tick(200);
  await settle();
  assert.equal(sent.length, count);
  assert.ok(sent.every(({ message, to }) => message.type === 'join' || !!to), 'never broadcast document contents');
  a.write('title', 'left');
  other.write('title', 'right');
  t.mock.timers.tick(80);
  await settle();
  assert.equal(a.read('title'), other.read('title'));
  assert.ok(['left', 'right'].includes(String(a.read('title'))));
  other.link.dispose();
  await settle();
  const left = sent.length;
  a.write('title', 'after close');
  t.mock.timers.tick(80);
  assert.equal(sent.length, left);
});

test('scenes isolate projects, versions, guest and read-only mounts, and catch up after resume', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { scene } = device();
  const a = open(scene('main').windows);
  const different = open(scene('different').windows, 'design:456');
  const version = open(scene('version').windows, 'design:123', '2');
  const other = scene('member');
  other.visit.scope = 'other-instance';
  const member = open(other.windows);
  const invited = scene('guest');
  invited.visit.scope = null;
  const guest = open(invited.windows);
  const readOnly = open(scene('viewer').windows);
  readOnly.page.writable = false;
  const sibling = scene('ios-editor-b');
  const b = open(sibling.windows);
  await settle();
  sibling.visit.paused = true;
  a.write('title', 'missed while asleep');
  t.mock.timers.tick(80);
  await settle();
  assert.equal(b.read('title'), 'initial');
  sibling.visit.paused = false;
  sibling.visit.resume();
  await settle();
  assert.equal(b.read('title'), 'missed while asleep');
  for (const isolated of [different, version, member, guest, readOnly]) assert.equal(isolated.page.applied, 0);
  sibling.visit.scope = 'new account';
  a.write('title', 'scope changed');
  t.mock.timers.tick(80);
  await settle();
  assert.equal(b.read('title'), 'missed while asleep');
});

test('Save As drops queued peer edits and ignores hook completions from the previous slot', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { scene } = device();
  const a = open(scene('main').windows);
  const sibling = scene('ios-editor-b');
  const b = open(sibling.windows);
  await settle();
  let release!: () => void;
  const hook = new Promise<void>(resolve => { release = resolve; });
  const apply = b.runtime.applyPatch;
  b.runtime.applyPatch = async (values, options) => {
    await apply(values, options);
    await hook;
  };
  a.write('title', 'before save');
  t.mock.timers.tick(80);
  await settle();
  assert.equal(b.read('title'), 'before save');
  a.write('subtitle', 'old slot only');
  t.mock.timers.tick(80);
  await settle();
  b.page.slot = 'design:copy';
  sibling.windows.saved(b.runtime);
  release();
  await settle();
  assert.equal(b.read('subtitle'), '');
  assert.equal(b.page.applied, 0);
  const copy = open(scene('copy').windows, 'design:copy');
  await settle();
  assert.equal(copy.read('title'), 'initial', 'no stale peer history is sent to new joiners');
  copy.write('subtitle', 'new slot only');
  t.mock.timers.tick(80);
  await settle();
  assert.equal(b.read('subtitle'), 'new slot only');
  assert.equal(b.page.applied, 1);
});

test('asset pins travel without object URLs, file inputs, nested files or binary data', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { scene, sent } = device();
  const a = open(scene('main').windows);
  const b = open(scene('ios-editor-b').windows);
  await settle();
  a.write('original', 'private-file');
  a.write('clips', [{ video: 'private-video' }]);
  a.write('boxes', [{ pixels: new Uint8Array([12, 34]) }]);
  a.write('photo', { id: 'user/upload/photo', version: 'v1', url: 'blob:local' });
  t.mock.timers.tick(80);
  await settle();
  const edit = sent.find(row => row.message.type === 'edit')?.message;
  assert.ok(edit?.type === 'edit');
  assert.deepEqual(edit.fields.map(field => field.id), ['photo']);
  assert.deepEqual(edit.fields[0]?.value, { id: 'user/upload/photo', version: 'v1' });
  assert.equal(b.page.resolves, 1);
  assert.equal(b.page.applied, 1);
});

test('library changes coalesce, bust cached project metadata and stop on unmount', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { scene } = device();
  const a = scene('main').windows;
  const b = scene('ios-editor-b');
  let uploads = 0, projects = 0, invalidations = 0;
  b.windows.profile({ async get() { return {}; }, async set() {}, subscribe: () => () => {}, bust: () => { invalidations++; } });
  const stop = b.windows.watch(async () => { uploads++; }, 'uploads');
  b.windows.watch(async () => { projects++; });
  a.publish('projects');
  a.publish('projects');
  t.mock.timers.tick(150);
  await settle();
  assert.deepEqual([invalidations, projects, uploads], [1, 1, 0]);
  a.publish('uploads');
  a.publish('projects');
  t.mock.timers.tick(150);
  await settle();
  assert.deepEqual([invalidations, projects, uploads], [2, 2, 1]);
  stop();
  b.visit.resume();
  await settle();
  assert.deepEqual([invalidations, projects, uploads], [3, 3, 1]);
});

test('Undo preserves peer writes and still works for independent inputs and local block lists', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { scene } = device();
  const a = open(scene('main').windows);
  const b = open(scene('ios-editor-b').windows);
  await settle();
  const stamp = collabHistoryStamp(a.runtime);
  a.page.locked = 'subtitle';
  b.write('title', 'peer');
  b.write('subtitle', 'blocked');
  t.mock.timers.tick(80);
  await settle();
  assert.equal(a.read('subtitle'), '');
  assert.equal(collabHistoryValue(a.runtime, 'title', a.read('title'), 'initial', 'old', stamp), 'peer');
  assert.deepEqual(collabHistoryValue(a.runtime, 'boxes', [1], [1], [0], stamp), [0]);
  assert.equal(collabHistoryValue(a.runtime, 'title', 'next', 'next', 'peer', collabHistoryStamp(a.runtime)), 'peer');
  a.link.dispose();
  assert.equal(collabHistoryStamp(a.runtime), undefined);
});

test('late join with identical structured values stays clean instead of reapplying', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { scene } = device();
  const a = open(scene('main').windows);
  await settle();
  a.write('photo', { id: 'user/upload/photo', version: 'v1' });
  t.mock.timers.tick(80);
  await settle();
  // Build a fresh scene whose runtime already loaded the same object from disk
  // (different key order, distinct reference, no local edits).
  const loaded = scene('loaded').windows;
  const page = { slot: 'design:123', applied: 0, resolves: 0 };
  const model = buildInputModel({ inputs: [{ id: 'photo', type: 'asset' }] })
    .map(item => item.id === 'photo' ? { ...item, value: { version: 'v1', id: 'user/upload/photo' } as InputValue } : item);
  const runtime: LocalEditor['runtime'] = {
    getModel: () => model,
    async applyPatch() { page.applied++; },
    async resolveRefs() { page.resolves++; },
  };
  loaded.mount({ runtime, tool: 'design', version: '1', slot: () => page.slot, writable: () => true, excluded: [], applied: () => { page.applied++; } });
  await settle();
  assert.equal(page.applied, 0);
  assert.equal(page.resolves, 0);
});
