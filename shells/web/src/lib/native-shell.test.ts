// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { setPlaybackAudioSession } from './native-shell.ts';

test('setPlaybackAudioSession switches to playback and restores the prior type on stop', () => {
  const prevDescriptor = Object.getOwnPropertyDescriptor(navigator, 'audioSession');
  const session = { type: 'ambient' };
  Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
  try {
    assert.equal(setPlaybackAudioSession(true), true);
    assert.equal(session.type, 'playback');
    // Calling true again while active keeps the original prior type.
    assert.equal(setPlaybackAudioSession(true), true);
    assert.equal(session.type, 'playback');
    assert.equal(setPlaybackAudioSession(false), false);
    assert.equal(session.type, 'ambient');
  } finally {
    if (prevDescriptor) Object.defineProperty(navigator, 'audioSession', prevDescriptor);
    else delete (navigator as { audioSession?: unknown }).audioSession;
  }
});

test('setPlaybackAudioSession no-ops safely when audioSession is absent', () => {
  const prevDescriptor = Object.getOwnPropertyDescriptor(navigator, 'audioSession');
  delete (navigator as { audioSession?: unknown }).audioSession;
  try {
    assert.equal(setPlaybackAudioSession(true), false);
    assert.equal(setPlaybackAudioSession(false), false);
  } finally {
    if (prevDescriptor) Object.defineProperty(navigator, 'audioSession', prevDescriptor);
  }
});
