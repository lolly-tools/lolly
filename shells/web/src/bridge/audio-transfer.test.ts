// SPDX-License-Identifier: MPL-2.0
/**
 * audio-transfer.test.ts - what `host.audio.analyse` hands the analysis worker.
 *
 * analyse() TRANSFERS its channels, which detaches them on this side. Two faults came
 * from that (2026-12-07): a library tune's render is shared by every caller that asks
 * while the render is running, so the first analysis detached the arrays the second
 * was about to send and Audiogram drew placeholder bars where MilkDrop should have
 * been; and a mono render sent as left and right puts one buffer in the list twice, which a
 * transfer list refuses.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

(globalThis as { Worker?: unknown }).Worker ??= class { postMessage(): void {} terminate(): void {} };
const { soleBuffers } = await import('./audio.ts');

test('soleBuffers: a buffer named twice is copied, so the list can be transferred', () => {
  const mono = new Float32Array([0.25, -0.5, 1]);
  const out = soleBuffers([mono, mono]);
  assert.equal(out[0], mono, 'the first use is passed as it is');
  assert.notEqual(out[1]!.buffer, mono.buffer);
  assert.deepEqual([...out[1]!], [...mono]);
  // The real proof: the platform accepts the transfer and both channels arrive whole.
  const sent = structuredClone({ channels: out }, { transfer: out.map((c) => c.buffer) });
  assert.deepEqual(sent.channels.map((c) => [...c]), [[0.25, -0.5, 1], [0.25, -0.5, 1]]);
});

test('soleBuffers: channels on their own buffers are passed untouched', () => {
  const l = new Float32Array(4);
  const r = new Float32Array(4);
  const out = soleBuffers([l, r]);
  assert.equal(out[0], l);
  assert.equal(out[1], r);
});

test('a library tune is copied before analysis, because its render is shared', () => {
  const src = readFileSync(fileURLToPath(new URL('./audio.ts', import.meta.url)), 'utf8');
  const at = src.indexOf('t.renderLofiTunePcm(recipe');
  assert.ok(at > 0, 'the tune branch is where this test expects');
  const branch = src.slice(at, src.indexOf('findings: []', at));
  assert.match(branch, /channels: \[left\.slice\(\), right\.slice\(\)\]/);
});
