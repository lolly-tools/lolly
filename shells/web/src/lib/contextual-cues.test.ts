// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/' });
globalThis.localStorage = dom.window.localStorage;

const {
  _resetContextualCuesForTests,
  detectInputMode,
  dismissCue,
  DISMISSED_CUES_KEY,
  headlineEditCueText,
  isCueDismissed,
  listDismissedCues,
  onCueStateChange,
  resetDismissedCues,
} = await import('./contextual-cues.ts');

test('contextual cues dismiss permanently per cue and restore through Show controls reset', () => {
  _resetContextualCuesForTests();
  let notifications = 0;
  const off = onCueStateChange(() => { notifications += 1; });
  try {
    assert.equal(isCueDismissed('starter-headline'), false);
    assert.equal(isCueDismissed('other-cue'), false);

    dismissCue('starter-headline');
    assert.equal(isCueDismissed('starter-headline'), true);
    assert.equal(isCueDismissed('other-cue'), false, 'dismissing one cue leaves other cues alone');
    assert.equal(localStorage.getItem(DISMISSED_CUES_KEY), 'starter-headline');
    assert.deepEqual(listDismissedCues(), ['starter-headline']);
    assert.equal(notifications, 1);

    resetDismissedCues();
    assert.equal(isCueDismissed('starter-headline'), false);
    assert.deepEqual(listDismissedCues(), []);
    assert.equal(localStorage.getItem(DISMISSED_CUES_KEY), null);
    assert.equal(notifications, 2);
  } finally {
    off();
    _resetContextualCuesForTests();
  }
});

test('detectInputMode and headlineEditCueText produce device-appropriate cues for touch, pointer and keyboard', () => {
  const prevMatch = globalThis.matchMedia;
  try {
    globalThis.matchMedia = ((q: string) => ({ matches: q === '(pointer: coarse)', media: q })) as unknown as typeof globalThis.matchMedia;
    assert.equal(detectInputMode(), 'touch');
    assert.match(headlineEditCueText('touch'), /Double-tap the headline/i);

    globalThis.matchMedia = ((q: string) => ({ matches: false, media: q })) as unknown as typeof globalThis.matchMedia;
    assert.equal(detectInputMode(), 'pointer');
    assert.match(headlineEditCueText('pointer'), /Double-click the headline/i);

    assert.equal(detectInputMode({ keyboard: true }), 'keyboard');
    assert.match(headlineEditCueText('keyboard'), /Press Enter to edit/i);
  } finally {
    globalThis.matchMedia = prevMatch;
  }
});
