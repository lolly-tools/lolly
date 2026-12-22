// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOutputOperator, createOutputReceiver, type OutputTransport } from './output-broadcast.ts';
import type { OutputReceiverState } from '../../../../../engine/src/output-sync.ts';

function createMemoryBus(): [OutputTransport, OutputTransport] {
  const subsA = new Set<(raw: string) => void>();
  const subsB = new Set<(raw: string) => void>();
  const a: OutputTransport = {
    send(raw) { for (const fn of subsB) fn(raw); },
    subscribe(fn) { subsA.add(fn); return () => subsA.delete(fn); },
    close() { subsA.clear(); },
  };
  const b: OutputTransport = {
    send(raw) { for (const fn of subsA) fn(raw); },
    subscribe(fn) { subsB.add(fn); return () => subsB.delete(fn); },
    close() { subsB.clear(); },
  };
  return [a, b];
}

test('operator sends live cues immediately, holds drafts, and blanks receiver on dispose', () => {
  const [opTx, rxTx] = createMemoryBus();
  const seen: OutputReceiverState[] = [];
  const op = createOutputOperator({
    channel: 'boardroom-1',
    toolId: 'design',
    bg: 'transparent',
    liveKeys: new Set(['scoreA', 'scoreB']),
    transport: opTx,
  });
  const rx = createOutputReceiver('boardroom-1', rxTx, (s) => seen.push(s));

  // Initial state stays held until explicitly revealed.
  assert.equal(rx.state().held, true);

  op.setHold(false);
  assert.equal(rx.state().held, false);

  // Live keys update immediately; title waits in staged.
  const res = op.editValues({ scoreA: 7, title: 'Draft Title' });
  assert.equal(res.sentLive, true);
  assert.deepEqual(res.staged, { title: 'Draft Title' });
  assert.equal(rx.state().values.scoreA, 7);
  assert.equal(rx.state().values.title, undefined);

  // Applying staged updates pushes cleanly.
  op.applyValues(res.staged);
  assert.equal(rx.state().values.title, 'Draft Title');

  // Lower-third cue and scene switch propagate cleanly.
  op.setScene('halftime', { visible: true, title: 'Halftime', subtitle: 'Q2 complete' });
  assert.equal(rx.state().sceneId, 'halftime');
  assert.equal(rx.state().lower?.title, 'Halftime');

  // Disposing operator immediately holds receiver to black.
  op.dispose();
  assert.equal(rx.state().held, true);
  assert.equal(rx.state().connected, false);
  assert.ok(seen.length >= 5);
  rx.dispose();
});
