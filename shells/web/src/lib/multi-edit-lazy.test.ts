// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { memberSaveValues, applySharedEdit, memberSelection, runtimeSaveValues, sessionSaveData, sessionSeedValues, type LazyMember } from './multi-edit-lazy.ts';
import type { Runtime } from '../../../../engine/src/runtime.js';
import type { InputValue } from '../../../../engine/src/inputs.js';

// A minimal fake runtime: records setInput calls; modelValues reads its store.
function fakeRuntime(store: Record<string, InputValue>): Runtime {
  return {
    async setInput(id: string, value: unknown) { store[id] = value as InputValue; },
  } as unknown as Runtime;
}
const model = (r: Runtime): Record<string, InputValue> => (r as unknown as { _store?: never }) && STORE.get(r)!;
const STORE = new WeakMap<Runtime, Record<string, InputValue>>();
function runtimeWith(store: Record<string, InputValue>): Runtime {
  const r = fakeRuntime(store);
  STORE.set(r, store);
  return r;
}

test('save reads the runtime model when a cell is live', () => {
  const store = { url: 'https://live.example', size: 4 };
  const m: LazyMember = { runtime: runtimeWith(store), values: { url: 'stale' }, dirty: false };
  assert.deepEqual(memberSaveValues(m, model), store);
});

test('save reads the buffered seed when a cell was never built', () => {
  const m: LazyMember = { runtime: null, values: { url: 'https://seed.example' }, dirty: false };
  assert.deepEqual(memberSaveValues(m, model), { url: 'https://seed.example' });
});

test('a shared edit on a live cell goes through its runtime', async () => {
  const store: Record<string, InputValue> = { url: 'old' };
  const m: LazyMember = { runtime: runtimeWith(store), values: {}, dirty: false };
  await applySharedEdit(m, 'url', 'https://new.example');
  assert.equal(store.url, 'https://new.example', 'runtime received the edit');
  assert.deepEqual(m.values, {}, 'the seed is not touched for a live cell');
  assert.equal(m.dirty, true);
});

test('a shared edit on a frozen cell buffers into the seed, so createRuntime picks it up', async () => {
  const m: LazyMember = { runtime: null, values: { url: 'https://seed.example' }, dirty: false };
  await applySharedEdit(m, 'url', 'https://buffered.example');
  // The buffered value is exactly what memberSaveValues (and the createRuntime seed) will use.
  assert.equal(m.values.url, 'https://buffered.example');
  assert.deepEqual(memberSaveValues(m, model), { url: 'https://buffered.example' });
  assert.equal(m.dirty, true);
});

// A stored session as the tool view saves it: inputs, token context and other meta.
const stored = () => ({
  __toolId: 'poster', __label: 'Card', __export_format: 'png', gap: 20, title: 'Hello',
  __tokenLinks: { gap: '{space.gap}' }, __tokenSelection: { appearance: 'night' },
});
// A runtime whose model and theme choices are given directly.
const liveRuntime = (model: Array<{ id: string; value: unknown; restoreTokenRef?: string }>, tokenSelection?: Record<string, string>): Runtime =>
  ({ getModel: () => model, tokenSelection }) as unknown as Runtime;

test('a session seed keeps its inputs and token context, and no other meta', () => {
  assert.deepEqual(sessionSeedValues(stored()), {
    gap: 20, title: 'Hello', __tokenLinks: { gap: '{space.gap}' }, __tokenSelection: { appearance: 'night' },
  });
});

test('a live runtime saves its theme choices and the previous link of each custom value', () => {
  const runtime = liveRuntime([
    { id: 'gap', value: 20, restoreTokenRef: '{space.gap}' },
    { id: 'pad', value: { ref: '{space.pad}', value: 8 }, restoreTokenRef: '{space.old}' },
    { id: 'title', value: 'Hello' },
  ], { appearance: 'night' });
  assert.deepEqual(runtimeSaveValues(runtime), {
    gap: 20, pad: { ref: '{space.pad}', value: 8 }, title: 'Hello',
    __tokenLinks: { gap: '{space.gap}' }, __tokenSelection: { appearance: 'night' },
  });
  assert.deepEqual(runtimeSaveValues(liveRuntime([{ id: 'title', value: 'Hello' }])), { title: 'Hello' }, 'no context, no keys');
});

test('the token context survives a load and save round trip, with the other meta', () => {
  const data = stored();
  const m: LazyMember = { runtime: null, values: sessionSeedValues(data), dirty: false };
  assert.deepEqual(sessionSaveData(data, memberSaveValues(m, runtimeSaveValues)), data);
});

test('a link restored before save drops the earlier Restore reference, built or not', async () => {
  const data = stored();
  const frozen: LazyMember = { runtime: null, values: sessionSeedValues(data), dirty: false };
  await applySharedEdit(frozen, 'gap', { ref: '{space.gap}', value: 36 });
  const fromSeed = sessionSaveData(data, memberSaveValues(frozen, runtimeSaveValues));
  assert.equal('__tokenLinks' in fromSeed, false);
  assert.deepEqual(fromSeed.gap, { ref: '{space.gap}', value: 36 });
  assert.deepEqual(fromSeed.__tokenSelection, { appearance: 'night' });
  assert.equal(fromSeed.__label, 'Card');

  const live: LazyMember = { runtime: liveRuntime([{ id: 'gap', value: { ref: '{space.gap}', value: 36 } }, { id: 'title', value: 'Hello' }]), values: {}, dirty: false };
  const fromRuntime = sessionSaveData(data, memberSaveValues(live, runtimeSaveValues));
  assert.equal('__tokenLinks' in fromRuntime, false);
  assert.equal('__tokenSelection' in fromRuntime, false, 'the runtime is authoritative for its theme choices too');
  assert.equal(fromRuntime.__export_format, 'png');
});

// ── The kind of communication (engine/src/communication-state.ts) ────────────

const KIND = 'event-invitation';
const storedWithKind = () => ({ ...stored(), __communication: KIND });

test('a session seed keeps its kind of communication, so the runtime is built with it', () => {
  assert.equal(sessionSeedValues(storedWithKind()).__communication, KIND);
  assert.equal('__communication' in sessionSeedValues(stored()), false, 'no kind, no key');
  assert.equal('__label' in sessionSeedValues(storedWithKind()), false, 'other meta still stays in the record');
});

test('a live runtime saves its kind of communication, and none when it has none', () => {
  const withKind = { getModel: () => [{ id: 'title', value: 'Hello' }], communication: KIND } as unknown as Runtime;
  assert.deepEqual(runtimeSaveValues(withKind), { title: 'Hello', __communication: KIND });
  const without = { getModel: () => [{ id: 'title', value: 'Hello' }] } as unknown as Runtime;
  assert.equal('__communication' in runtimeSaveValues(without), false);
});

test('the kind of communication survives a load and save round trip, built or not', async () => {
  const data = storedWithKind();
  const frozen: LazyMember = { runtime: null, values: sessionSeedValues(data), dirty: false };
  await applySharedEdit(frozen, 'title', 'Edited');
  const fromSeed = sessionSaveData(data, memberSaveValues(frozen, runtimeSaveValues));
  assert.equal(fromSeed.__communication, KIND);
  assert.equal(fromSeed.title, 'Edited');

  const live: LazyMember = { runtime: { getModel: () => [{ id: 'title', value: 'Edited' }], communication: KIND } as unknown as Runtime, values: {}, dirty: false };
  assert.equal(sessionSaveData(data, memberSaveValues(live, runtimeSaveValues)).__communication, KIND);
  // A record the runtime could not read keeps the kind it stored: nothing here drops the kind.
  const unread: LazyMember = { runtime: { getModel: () => [{ id: 'title', value: 'Edited' }] } as unknown as Runtime, values: {}, dirty: false };
  assert.equal(sessionSaveData(data, memberSaveValues(unread, runtimeSaveValues)).__communication, KIND);
});

test('a real runtime seeded the way multi-edit seeds one states the session\'s kind and saves it back', async () => {
  const { loadTool } = await import('../../../../engine/src/loader.ts');
  const { createRuntime } = await import('../../../../engine/src/runtime.ts');
  const { savedCommunication } = await import('../../../../engine/src/communication-state.ts');
  const { createMockHost } = await import('../../../../packages/core/src/mock-host.ts');
  const manifest = { id: 'notice', name: 'Notice', version: '1.0.0', engineVersion: '^1.0.0', status: 'official', inputs: [{ id: 'heading', type: 'text', default: 'Service update' }], render: { width: 100, height: 100, formats: ['svg'] } };
  const tool = await loadTool('notice', async path => path.endsWith('tool.json') ? JSON.stringify(manifest) : '<svg><text>{{heading}}</text></svg>');
  const host = createMockHost();
  host.log = () => {}; // no token document here, so the kind is stated and left unchecked
  const record = { __toolId: 'notice', __label: 'Notice', heading: 'Water main works', __communication: KIND };
  const seed = sessionSeedValues(record);
  // views/multi-edit.ts ensureRuntime: the seed, and the kind by name.
  const runtime = await createRuntime(tool, host, seed, { savedSession: true, communication: savedCommunication(seed) });
  try {
    assert.equal(runtime.communication, KIND);
    const saved = sessionSaveData(record, memberSaveValues({ runtime, values: seed, dirty: false }, runtimeSaveValues));
    assert.equal(saved.__communication, KIND);
    assert.equal(saved.heading, 'Water main works');
    assert.equal(saved.__label, 'Notice');
  } finally { await runtime.destroy(); }
});

// ── Theme choices (plans/319 A6) ─────────────────────────────────────────────

const DARK = { '': 'dark' };
const PERSIMMON = { '': 'light', colourway: 'persimmon' };

test('a frozen cell shows the theme its seed carries; a live one shows its runtime\'s', () => {
  assert.deepEqual(memberSelection({ runtime: null, values: sessionSeedValues({ title: 'Hi', __tokenSelection: DARK }) }), DARK);
  assert.deepEqual(memberSelection({ runtime: { tokenSelection: PERSIMMON }, values: { __tokenSelection: DARK } }), PERSIMMON, 'once built, the runtime decides');
  assert.equal(memberSelection({ runtime: { tokenSelection: undefined }, values: { __tokenSelection: DARK } }), undefined, 'a runtime with no choices has none');
  assert.equal(memberSelection({ runtime: null, values: { title: 'Hi' } }), undefined);
  assert.equal(memberSelection({ runtime: null, values: { __tokenSelection: 'dark' } }), undefined, 'a damaged stored map is no choice, as the runtime reads it');
  assert.equal(memberSelection({ runtime: null, values: { __tokenSelection: {} } }), undefined);
});
