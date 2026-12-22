// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyOutputMessage,
  createOutputReceiverState,
  isValidOutputChannel,
  normalizeOutputBg,
  parseOutputMessage,
  parseOutputMode,
  serializeOutputMessage,
  splitCuePatch,
} from './output-sync.ts';

test('normalizeOutputBg accepts transparent and strict hex values only', () => {
  assert.equal(normalizeOutputBg('transparent'), 'transparent');
  assert.equal(normalizeOutputBg(' TRANSPARENT '), 'transparent');
  assert.equal(normalizeOutputBg('00ff00'), '#00ff00');
  assert.equal(normalizeOutputBg('#0F0A'), '#0f0a');
  assert.equal(normalizeOutputBg('#11223344'), '#11223344');
  assert.equal(normalizeOutputBg('red'), null);
  assert.equal(normalizeOutputBg('url(javascript:alert(1))'), null);
  assert.equal(normalizeOutputBg('#12345'), null);
  assert.equal(normalizeOutputBg(''), null);
});

test('parseOutputMode and isValidOutputChannel validate strictly', () => {
  assert.equal(parseOutputMode('clean'), 'clean');
  assert.equal(parseOutputMode(' CLEAN '), 'clean');
  assert.equal(parseOutputMode('dirty'), null);
  assert.equal(isValidOutputChannel('boardroom_01-a.b'), true);
  assert.equal(isValidOutputChannel('../evil'), false);
  assert.equal(isValidOutputChannel(''), false);
});

test('splitCuePatch separates live cues from staged edits and drops prototype keys', () => {
  const { live, staged } = splitCuePatch(
    { homeScore: 12, awayScore: 9, title: 'Finals', __proto__: 'bad' } as Record<string, string | number>,
    new Set(['homeScore', 'awayScore']),
  );
  assert.deepEqual(live, { homeScore: 12, awayScore: 9 });
  assert.deepEqual(staged, { title: 'Finals' });
  assert.equal(Object.hasOwn(staged, '__proto__'), false);
});

test('parseOutputMessage rejects malformed, oversized, prototype-polluting and unsafe-logo payloads', () => {
  assert.equal(parseOutputMessage('not json'), null);
  assert.equal(parseOutputMessage({ v: 2, type: 'hold', channel: 'c1', seq: 1, held: false }), null);
  assert.equal(parseOutputMessage({ v: 1, type: 'hold', channel: 'bad channel', seq: 1, held: false }), null);
  assert.equal(parseOutputMessage('{"v":1,"type":"patch","channel":"c1","seq":2,"baseSeq":1,"values":{"__proto__":"x"}}'), null);
  assert.equal(
    parseOutputMessage({
      v: 1,
      type: 'snapshot',
      channel: 'c1',
      seq: 1,
      toolId: 'design',
      bg: 'transparent',
      held: false,
      sceneId: null,
      values: {},
      media: { title: 'Demo', logoUrl: 'javascript:alert(1)' },
    }),
    null,
  );
  const ok = parseOutputMessage({
    v: 1,
    type: 'snapshot',
    channel: 'c1',
    seq: 1,
    toolId: 'design',
    bg: '#00ff00',
    held: false,
    sceneId: 's1',
    values: { homeScore: 3 },
    media: { title: 'Demo', artist: 'Lolly', logoUrl: 'https://lolly.tools/logo.svg' },
  });
  assert.ok(ok && ok.type === 'snapshot');
  assert.equal(ok.bg, '#00ff00');
  assert.ok(serializeOutputMessage(ok));
});

test('applyOutputMessage orders diffs, detects gaps and holds on disconnect', () => {
  let state = createOutputReceiverState('room-1');
  assert.equal(state.held, true);

  const snap = parseOutputMessage({
    v: 1,
    type: 'snapshot',
    channel: 'room-1',
    seq: 1,
    toolId: 'design',
    bg: 'transparent',
    held: false,
    sceneId: 'main',
    values: { home: 0, away: 0 },
  })!;
  let res = applyOutputMessage(state, snap);
  assert.equal(res.accepted, true);
  assert.equal(res.needsSnapshot, false);
  state = res.state;
  assert.equal(state.held, false);

  // Gap forces snapshot request without corrupting state.
  const gapped = parseOutputMessage({ v: 1, type: 'patch', channel: 'room-1', seq: 4, baseSeq: 3, values: { home: 99 } })!;
  res = applyOutputMessage(state, gapped);
  assert.equal(res.accepted, false);
  assert.equal(res.needsSnapshot, true);
  assert.equal(state.values.home, 0);

  // In-sequence patch applies cleanly.
  const patch = parseOutputMessage({ v: 1, type: 'patch', channel: 'room-1', seq: 2, baseSeq: 1, values: { home: 1 } })!;
  res = applyOutputMessage(state, patch);
  assert.equal(res.accepted, true);
  state = res.state;
  assert.equal(state.values.home, 1);

  // Stale replay is ignored.
  const replay = parseOutputMessage({ v: 1, type: 'patch', channel: 'room-1', seq: 2, baseSeq: 1, values: { home: 5 } })!;
  res = applyOutputMessage(state, replay);
  assert.equal(res.accepted, false);
  assert.equal(state.values.home, 1);

  // Immediate cue updates one field cleanly.
  const cue = parseOutputMessage({ v: 1, type: 'cue', channel: 'room-1', seq: 3, cue: { id: 'away', value: 2 } })!;
  res = applyOutputMessage(state, cue);
  state = res.state;
  assert.equal(state.values.away, 2);

  // Disconnect immediately holds to black.
  const bye = parseOutputMessage({ v: 1, type: 'bye', channel: 'room-1', seq: 4 })!;
  res = applyOutputMessage(state, bye);
  assert.equal(res.state.held, true);
  assert.equal(res.state.connected, false);
});
