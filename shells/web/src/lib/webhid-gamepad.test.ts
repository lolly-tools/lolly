// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isNintendoGamepadLayout,
  resolveGamepadRoleButtons,
  resolveGamepadSticksAndDpad,
} from './gamepad-focus.ts';
import {
  decodeSwitchHidReport,
  getWebHidGamepads,
  isGamepadHidDevice,
  requestWebHidGamepad,
  type WebHidDeviceLike,
  type WebHidInputReportEventLike,
} from './webhid-gamepad.ts';

test('decodeSwitchHidReport decodes Bluetooth 0x3F Switch Pro Controller buttons, hat D-pad, and 16-bit sticks', () => {
  const buf = new ArrayBuffer(11);
  const view = new DataView(buf);
  // Byte 0: A (0x02) + R (0x20)
  view.setUint8(0, 0x02 | 0x20);
  // Byte 1: Plus/Start (0x02)
  view.setUint8(1, 0x02);
  // Byte 2: Hat = 4 (Down)
  view.setUint8(2, 4);
  // Bytes 3..4: Left Stick X pushed right (32768 + 20000)
  view.setUint16(3, 52768, true);
  // Bytes 5..6: Left Stick Y neutral (32768)
  view.setUint16(5, 32768, true);
  // Bytes 7..8: Right Stick X neutral (32768)
  view.setUint16(7, 32768, true);
  // Bytes 9..10: Right Stick Y pushed up (32768 - 25000)
  view.setUint16(9, 7768, true);

  const decoded = decodeSwitchHidReport(0x3f, view);
  assert.ok(decoded, '0x3F report decoded');
  assert.equal(decoded.buttons[1], true, 'Switch A mapped to standard East button 1');
  assert.equal(decoded.buttons[0], false, 'Switch B unpressed');
  assert.equal(decoded.buttons[5], true, 'R mapped to button 5');
  assert.equal(decoded.buttons[9], true, 'Plus mapped to Start button 9');
  assert.equal(decoded.buttons[13], true, 'Hat=4 mapped to D-pad Down button 13');
  assert.equal(decoded.buttons[12], false, 'D-pad Up false');
  assert.ok(decoded.axes[0] > 0.75, `Left stick X > 0.75 (got ${decoded.axes[0]})`);
  assert.equal(decoded.axes[1], 0, 'Left stick Y neutral');
  assert.equal(decoded.axes[3], -1, 'Right stick Y pushed fully up (-1)');
});

test('decodeSwitchHidReport decodes Full 0x30 Switch Pro Controller report and inverts vertical 12-bit stick polarity', () => {
  const buf = new ArrayBuffer(48);
  const view = new DataView(buf);
  // Byte 2 (right): B (0x04) + X (0x02)
  view.setUint8(2, 0x04 | 0x02);
  // Byte 3 (shared): Minus (0x01)
  view.setUint8(3, 0x01);
  // Byte 4 (left): D-pad Left (0x08) + L (0x40)
  view.setUint8(4, 0x08 | 0x40);

  // Pack 12-bit Left Stick: lx = 2048 (neutral), ly = 2048 + 1450 = 3498 (physical UP in 0x30 -> -1.0)
  const lx = 2048;
  const ly = 3498;
  view.setUint8(5, lx & 0xff);
  view.setUint8(6, ((lx >> 8) & 0x0f) | ((ly & 0x0f) << 4));
  view.setUint8(7, (ly >> 4) & 0xff);

  // Pack 12-bit Right Stick neutral (2048, 2048)
  view.setUint8(8, 2048 & 0xff);
  view.setUint8(9, ((2048 >> 8) & 0x0f) | ((2048 & 0x0f) << 4));
  view.setUint8(10, (2048 >> 4) & 0xff);

  const decoded = decodeSwitchHidReport(0x30, view);
  assert.ok(decoded, '0x30 report decoded');
  assert.equal(decoded.buttons[0], true, 'Switch B mapped to button 0');
  assert.equal(decoded.buttons[3], true, 'Switch X mapped to button 3');
  assert.equal(decoded.buttons[4], true, 'L mapped to button 4');
  assert.equal(decoded.buttons[8], true, 'Minus mapped to Select button 8');
  assert.equal(decoded.buttons[14], true, 'D-pad Left mapped to button 14');
  assert.equal(decoded.axes[0], 0, 'Left stick X neutral');
  assert.equal(decoded.axes[1], -1, 'Left stick Y physical up inverted to -1');
});

test('requestWebHidGamepad attaches Switch Pro Controller, deduplicates USB Gamepad API, and maps Nintendo roles', async () => {
  const listeners = new Map<string, Set<(ev: WebHidInputReportEventLike) => void>>();
  let opened = false;
  const fakeDevice: WebHidDeviceLike = {
    vendorId: 0x057e,
    productId: 0x2009,
    productName: 'Pro Controller',
    get opened() {
      return opened;
    },
    collections: [{ usagePage: 0x01, usage: 0x05 }],
    async open() {
      opened = true;
    },
    async close() {
      opened = false;
    },
    addEventListener(type, cb) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(cb);
    },
    removeEventListener(type, cb) {
      listeners.get(type)?.delete(cb);
    },
  };

  assert.equal(isGamepadHidDevice(fakeDevice), true);

  const prevNav = globalThis.navigator;
  let requestSyncCheck = false;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      hid: {
        async getDevices() {
          return [];
        },
        async requestDevice() {
          requestSyncCheck = true;
          return [fakeDevice];
        },
      },
    },
  });

  try {
    const promise = requestWebHidGamepad();
    assert.equal(requestSyncCheck, true, 'requestDevice invoked synchronously inside user gesture');
    const ok = await promise;
    assert.equal(ok, true);

    // Emit a Bluetooth 0x3F input report pressing D-pad Right and engraved A.
    const buf = new ArrayBuffer(11);
    const view = new DataView(buf);
    view.setUint8(0, 0x02); // Switch A
    view.setUint8(2, 2);    // Hat Right
    view.setUint16(3, 32768, true);
    view.setUint16(5, 32768, true);
    view.setUint16(7, 32768, true);
    view.setUint16(9, 32768, true);
    for (const cb of listeners.get('inputreport') ?? []) {
      cb({ device: fakeDevice, reportId: 0x3f, data: view });
    }

    const pads = getWebHidGamepads([]);
    assert.equal(pads.length, 1);
    const pad = pads[0]!;
    assert.equal(isNintendoGamepadLayout(pad), true);
    assert.deepEqual(resolveGamepadRoleButtons(pad), {
      confirm: 1,
      back: 0,
      search: 3,
      options: 2,
    });
    assert.equal(pad.buttons[1]?.pressed, true, 'confirm button pressed');
    const resolved = resolveGamepadSticksAndDpad(pad);
    assert.equal(resolved.dpad, 'right');

    // When navigator.getGamepads() already includes the same 057e:2009 device (e.g. USB), deduplicate.
    const deduped = getWebHidGamepads([
      {
        id: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)',
        connected: true,
      } as unknown as Gamepad,
    ]);
    assert.equal(deduped.length, 0, 'deduplicated when native Gamepad API already exposes device');
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: prevNav,
    });
  }
});
