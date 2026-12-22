// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCastReceiverUrl, createCastSenderController } from './cast-sender.ts';

test('buildCastReceiverUrl refuses disabled consent, non-HTTPS origins and invalid channels', () => {
  assert.equal(buildCastReceiverUrl({ enabled: false, baseOrigin: 'https://lolly.tools', channel: 'room1' }), null);
  assert.equal(buildCastReceiverUrl({ enabled: true, baseOrigin: 'http://lolly.tools', channel: 'room1' }), null);
  assert.equal(buildCastReceiverUrl({ enabled: true, baseOrigin: 'https://lolly.tools', channel: '../bad' }), null);
  assert.equal(
    buildCastReceiverUrl({ enabled: true, baseOrigin: 'https://lolly.tools/app', channel: 'room-1', bg: '#00ff00' }),
    'https://lolly.tools/?iframe=1&_output=clean&_channel=room-1&_bg=%2300ff00',
  );
});

test('createCastSenderController never loads SDK without explicit user consent', async () => {
  let loads = 0;
  const ctrl = createCastSenderController(async () => {
    loads++;
    return true;
  });
  await ctrl.enable({ enabled: false, baseOrigin: 'https://lolly.tools', channel: 'room1' });
  assert.equal(loads, 0);
  assert.equal(ctrl.state().activeReceiverUrl, null);

  const on = await ctrl.enable({ enabled: true, baseOrigin: 'https://lolly.tools', channel: 'room1' });
  assert.equal(loads, 1);
  assert.equal(on.consented, true);
  assert.ok(on.activeReceiverUrl?.includes('_output=clean'));

  const off = ctrl.disable();
  assert.equal(off.activeReceiverUrl, null);
  assert.equal(off.consented, false);
});
