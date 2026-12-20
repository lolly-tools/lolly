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
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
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

test('starter cue updates in place preserving focus, gates Make another on confirmed delivery, and restores via Show controls', () => {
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
    onAdjustColour: (hex) => { applied.push(hex); },
    onUndo: () => { undos += 1; },
    onDownload: () => { downloads += 1; },
    onMakeAnother: () => { makeAnotherCalls += 1; },
  });

  try {
    const undoBtn = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-undo]')!;
    const makeAnother = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-make-another]')!;
    const blueSwatch = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-colour="#2F62C9"]')!;
    const firstSwatch = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-colour]')!;

    assert.equal(undoBtn.hidden, true, 'Undo stays hidden before an adjustment');
    assert.equal(makeAnother.hidden, true, 'Make another stays hidden before a confirmed download');

    // Keyboard modality switch patches text in place without replacing focused controls.
    blueSwatch.focus();
    assert.equal(document.activeElement, blueSwatch);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.match(cue.el.querySelector('[data-first-piece-text]')?.textContent ?? '', /Press Enter to edit/i);
    assert.equal(document.activeElement, blueSwatch, 'keyboard focus stays on the swatch after modality update');

    // Selecting a colour patches aria-pressed in place and preserves focus on the exact button.
    blueSwatch.click();
    assert.deepEqual(applied, ['#2F62C9']);
    assert.equal(blueSwatch.getAttribute('aria-pressed'), 'true');
    assert.equal(undoBtn.hidden, false);
    assert.equal(document.activeElement, blueSwatch, 'focus remains on the chosen swatch');

    // Clicking Undo while focused on Undo moves focus cleanly to a visible swatch (never body).
    undoBtn.focus();
    undoBtn.click();
    assert.equal(undos, 1);
    assert.equal(undoBtn.hidden, true);
    assert.equal(document.activeElement, firstSwatch, 'focus moves cleanly when Undo hides');

    // Failed or cancelled deliveries NEVER reveal Make another.
    cue.el.querySelector<HTMLButtonElement>('[data-first-piece-download]')!.click();
    assert.equal(downloads, 1);
    actionsEl.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok: false, state: 'failed', cancelled: false },
    }));
    assert.equal(makeAnother.hidden, true, 'failed export never shows Make another');
    actionsEl.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok: false, state: 'ready', cancelled: true },
    }));
    assert.equal(makeAnother.hidden, true, 'cancelled save never shows Make another');

    // Browser download request shows honest "Download started." copy (never claims "Saved.").
    actionsEl.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok: true, state: 'requested', cancelled: false },
    }));
    assert.equal(cue.el.querySelector('[data-first-piece-text]')?.textContent, 'Download started.');
    assert.equal(makeAnother.hidden, false, 'download started shows Make another');

    // Confirmed File System Access / native save updates copy to "Saved.".
    actionsEl.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok: true, state: 'saved', cancelled: false },
    }));
    assert.equal(cue.el.querySelector('[data-first-piece-text]')?.textContent, 'Saved.');
    assert.equal(makeAnother.hidden, false, 'confirmed save shows Make another');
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

test('starter owns one repeat menu through export and teardown, with a fallback before arming', async () => {
  const { afterExport } = await import('./make-another.ts');
  _resetContextualCuesForTests();
  document.body.innerHTML = '<main><section><p></p></section></main>';
  const root = document.querySelector('main')!;
  const eventsEl = root.querySelector('section')!;
  let fallback = 0, repeats = 0;
  const cue = mountFirstPieceCue({ root, eventsEl, onAdjustColour() {}, onDownload() {}, onMakeAnother() { fallback++; } });
  cue.markExported();
  const button = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-make-another]')!;
  button.click();
  assert.equal(fallback, 1);
  afterExport(eventsEl, eventsEl.querySelector('p')!, () => repeats++, () => {});
  for (let i = 0; i < 2; i++) eventsEl.dispatchEvent(new CustomEvent('lolly:export-delivered', { detail: { ok: true, state: 'saved' } }));
  assert.equal(button.hidden, true);
  assert.equal(root.querySelectorAll('summary').length, 1);
  cue.el.querySelector('summary')!.click();
  cue.el.querySelector('details button')!.dispatchEvent(new dom.window.MouseEvent('click'));
  assert.equal(repeats, 1);
  cue.destroy();
  assert.equal(root.querySelector('details'), null);
});
