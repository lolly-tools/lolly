// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/tool/design?template=brand-starter' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.CustomEvent = dom.window.CustomEvent;
const dlgProto = dom.window.HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void; close?: () => void };
if (!dlgProto.showModal) {
  dlgProto.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', ''); };
}
if (!dlgProto.close) {
  dlgProto.close = function close(this: HTMLDialogElement) { this.removeAttribute('open'); };
}

const { mountFirstPieceCue, FIRST_PIECE_CUE_ID } = await import('./first-piece-cue.ts');
const { _resetContextualCuesForTests, isCueDismissed, resetDismissedCues } = await import('../lib/contextual-cues.ts');
const { showToolGuide } = await import('./tool-guide.ts');

test('starter cue renders device-appropriate guidance, live colour adjustment with Undo, Download, and post-export Make another', () => {
  _resetContextualCuesForTests();
  document.body.innerHTML = '<div id="tool-view"><div id="actions"></div></div>';
  const root = document.getElementById('tool-view')!;
  const actionsEl = document.getElementById('actions')!;

  const applied: string[] = [];
  let undos = 0;
  let downloads = 0;
  let makeAnotherCalls = 0;

  const cue = mountFirstPieceCue({
    root,
    eventsEl: actionsEl,
    inputMode: 'touch',
    onAdjustColour: (hex) => { applied.push(hex); },
    onUndo: () => { undos += 1; },
    onDownload: () => { downloads += 1; },
    onMakeAnother: () => { makeAnotherCalls += 1; },
  });

  try {
    assert.match(cue.el.querySelector('[data-first-piece-text]')?.textContent ?? '', /Double-tap the headline/i);
    assert.equal(cue.el.querySelector('[data-first-piece-undo]'), null, 'Undo appears only after an adjustment');
    assert.equal(cue.el.querySelector('[data-first-piece-make-another]'), null, 'Make another appears only after download');

    // Switch modality to keyboard and verify cue updates cleanly.
    cue.setInputMode('keyboard');
    assert.match(cue.el.querySelector('[data-first-piece-text]')?.textContent ?? '', /Press Enter to edit/i);

    // One relevant adjustment + immediate Undo.
    cue.el.querySelector<HTMLButtonElement>('[data-first-piece-colour="#2F62C9"]')!.click();
    assert.deepEqual(applied, ['#2F62C9']);
    const undoBtn = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-undo]');
    assert.ok(undoBtn, 'Undo appears after choosing a poster colour');
    undoBtn.click();
    assert.equal(undos, 1);

    // Download action + export completion unlocks one optional Make another button.
    cue.el.querySelector<HTMLButtonElement>('[data-first-piece-download]')!.click();
    assert.equal(downloads, 1);
    actionsEl.dispatchEvent(new CustomEvent('lolly:export-complete', { bubbles: true }));
    const makeAnother = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-make-another]');
    assert.ok(makeAnother, 'Make another appears after a successful download');
    makeAnother.click();
    assert.equal(makeAnotherCalls, 1);

    // Permanent dismiss hides the cue; Show controls in the help guide brings the cue back.
    cue.el.querySelector<HTMLButtonElement>('[data-first-piece-dismiss]')!.click();
    assert.equal(isCueDismissed(FIRST_PIECE_CUE_ID), true);
    assert.equal(cue.el.hidden, true);

    const modal = showToolGuide({ id: 'design', guide: { title: 'Help', tracks: [{ id: 'basics', label: 'Basics', steps: ['Edit text.'] }] } });
    const showControlsBtn = document.querySelector<HTMLButtonElement>('[data-show-controls]');
    assert.ok(showControlsBtn, 'help dialog exposes Show controls when cues were dismissed');
    showControlsBtn.click();
    assert.equal(isCueDismissed(FIRST_PIECE_CUE_ID), false);
    assert.equal(cue.el.hidden, false, 'Show controls brings the cue back');
    modal?.close();
  } finally {
    cue.destroy();
    resetDismissedCues();
    _resetContextualCuesForTests();
  }
});
