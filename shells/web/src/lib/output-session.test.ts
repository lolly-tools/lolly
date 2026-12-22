// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyOutputModeAttr,
  hasNativeOutputBridge,
  nativeAudioRoutePicker,
  outputParamsFromUrl,
  parseNativeOutputStatus,
  setNativeCameraAccessory,
} from './output-session.ts';

test('outputParamsFromUrl reads query and hash query params safely', () => {
  assert.deepEqual(
    outputParamsFromUrl('https://lolly.tools/?_output=clean&_bg=transparent&_channel=room-1'),
    { mode: 'clean', bg: 'transparent', channel: 'room-1' },
  );
  assert.deepEqual(
    outputParamsFromUrl('https://lolly.tools/#/tool/design?_output=clean&_bg=00ff00&_channel=bad/id'),
    { mode: 'clean', bg: '#00ff00', channel: null },
  );
  assert.deepEqual(
    outputParamsFromUrl('https://lolly.tools/?_output=other&_bg=red'),
    { mode: null, bg: null, channel: null },
  );
});

test('applyOutputModeAttr stamps data-lolly-output and validated background', () => {
  const attrs = new Map<string, string>();
  const props = new Map<string, string>();
  const root = {
    setAttribute(k: string, v: string) { attrs.set(k, v); },
    style: {
      background: '',
      setProperty(k: string, v: string) { props.set(k, v); },
    },
  } as unknown as HTMLElement;
  applyOutputModeAttr(root, 'https://lolly.tools/?_output=clean&_bg=%230f172a');
  assert.equal(attrs.get('data-lolly-output'), 'clean');
  assert.equal(props.get('--lolly-output-bg'), '#0f172a');
  assert.equal(root.style.background, '#0f172a');
});

test('native output controls and status parser handle absent and valid hooks cleanly', () => {
  const sent: Array<Record<string, unknown>> = [];
  const fakeWin = {
    __lollyOutputControl: (cmd: Record<string, unknown>) => sent.push(cmd),
    __lollyPickAudioRoute: () => true,
  } as unknown as Window;

  assert.equal(setNativeCameraAccessory(true, fakeWin), true);
  assert.equal(hasNativeOutputBridge({ __lollyOutputSend: () => {} } as unknown as Window), true);
  assert.equal(hasNativeOutputBridge({} as Window), false);
  assert.deepEqual(sent, [{ action: 'setCameraAccessory', enabled: true }]);
  assert.equal(nativeAudioRoutePicker(fakeWin)?.(), true);
  assert.equal(setNativeCameraAccessory(false, {} as Window), false);

  assert.deepEqual(parseNativeOutputStatus(null), {
    outputConnected: false,
    externalAvailable: false,
    cameraAccessoryAvailable: false,
    cameraAccessoryEnabled: false,
  });
  assert.deepEqual(
    parseNativeOutputStatus({ outputConnected: true, cameraAccessoryAvailable: true, cameraAccessoryEnabled: 'yes' }),
    {
      outputConnected: true,
      externalAvailable: false,
      cameraAccessoryAvailable: true,
      cameraAccessoryEnabled: false,
    },
  );
});
