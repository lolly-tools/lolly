// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDeterministicTestHost } from '../src/deterministic-test-host.ts';

test('deterministic test host reproduces clock and PRNG sequence exactly across instances', () => {
  const a = createDeterministicTestHost({ now: '2027-01-01T00:00:00.000Z', seed: 42 });
  const b = createDeterministicTestHost({ now: '2027-01-01T00:00:00.000Z', seed: 42 });
  const drawsA = [a.random(), a.random(), a.random()];
  const drawsB = [b.random(), b.random(), b.random()];
  assert.deepEqual(drawsA, drawsB);
  assert.equal(a.nowIso(), '2027-01-01T00:00:00.000Z');
  assert.equal(a.advanceClock(5_000), Date.parse('2027-01-01T00:00:05.000Z'));
  assert.equal(a.snapshot().randomDraws, 3);
  assert.equal(a.snapshot().clockReads, 1);
});

test('deterministic test host isolates state clones and refuses network calls', async () => {
  const host = createDeterministicTestHost();
  const payload = { nested: { count: 1 } };
  await host.state.save('s1', payload);
  payload.nested.count = 99;
  const loaded = (await host.state.load('s1')) as { nested: { count: number } };
  assert.equal(loaded.nested.count, 1);
  loaded.nested.count = 123;
  assert.equal(((await host.snapshot().state.get('s1')) as { nested: { count: number } }).nested.count, 1);

  await assert.rejects(
    () => host.net!.fetch('https://example.test/data.json'),
    /refused network call/,
  );
  assert.deepEqual(host.snapshot().deniedNetworkUrls, ['https://example.test/data.json']);
  assert.equal(await host.net!.isAllowed?.('https://example.test'), false);
});

test('deterministic test host validates clock and seed defaults', () => {
  const host = createDeterministicTestHost({ refuseNetwork: false });
  assert.equal(host.net, undefined);
  assert.throws(() => createDeterministicTestHost({ now: 'not-a-date' }), /Invalid deterministic host clock/);
  assert.throws(() => host.advanceClock(Number.NaN), /Invalid clock advance/);
});
