// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { CompareAPI, ComparisonResult, ComparisonSource } from '@lolly-tools/core/host-v1';
import type { RevisionEntry, RevisionHistoryAPI } from '../bridge/revision-history.ts';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost', pretendToBeVisual: true });
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  DOMParser: dom.window.DOMParser,
  Event: dom.window.Event,
  KeyboardEvent: dom.window.KeyboardEvent,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
});
dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };

const { historyComparisonSource, mountHistoryComparison } = await import('./history-comparison.ts');

const IMG_BEFORE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const IMG_AFTER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const entry: RevisionEntry = {
  id: 'retained-id',
  slot: 'design:one',
  documentId: 'one',
  parentId: null,
  toolId: 'design',
  label: 'Before',
  at: '2026-09-10T10:00:00Z',
  reason: 'save',
  hash: 'fixture',
  bytes: 20,
  assetRefs: [],
};

const fakeCompareApi: CompareAPI = {
  async run(request): Promise<ComparisonResult> {
    const beforeVal = (request.before.content.kind === 'structure' ? request.before.content.value : {}) as Record<string, unknown>;
    const afterVal = (request.after.content.kind === 'structure' ? request.after.content.value : {}) as Record<string, unknown>;
    return {
      version: 1,
      before: request.before.identity,
      after: request.after.identity,
      mode: 'structure',
      options: request.options ?? {},
      equality: 'different',
      byteEquality: 'different',
      appearance: 'not-compared',
      completeness: 'complete',
      alignment: 'object-keys-ordered-arrays',
      summary: { added: 0, removed: 0, changed: 1, moved: 0, total: 1 },
      changes: [{
        kind: 'changed',
        before: { path: ['text'] },
        after: { path: ['text'] },
        beforeValue: JSON.stringify(beforeVal.text),
        afterValue: JSON.stringify(afterVal.text),
      }],
      detailsTruncated: false,
      limitations: [],
    };
  },
};

test('a missing retained revision is unavailable and is never replaced by current state', async () => {
  const reads: string[] = [];
  await assert.rejects(historyComparisonSource({ read: async id => { reads.push(id); return null; } }, entry), /no longer available/);
  assert.deepEqual(reads, ['retained-id']);
});

test('visual compare wires live currentPreview, switches modes, expands modal, and keeps confidential values hidden until opted in', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const history = {
    read: async () => ({ __toolId: 'design', text: 'old confidential text' }),
    preview: async () => IMG_BEFORE,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:design:one', kind: 'state', label: 'Current creation' },
    content: { kind: 'structure', value: { __toolId: 'design', text: 'unsaved secret text' } },
  };
  let previewCalls = 0;

  const dispose = await mountHistoryComparison(root, history, entry, currentSource, controller.signal, {
    currentPreview: async () => { previewCalls++; return IMG_AFTER; },
    compareApi: fakeCompareApi,
  });

  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(previewCalls, 1, 'live currentPreview is invoked on Compare with current');

    const pair = root.querySelector<HTMLElement>('.revision-history-comparison-pair')!;
    assert.equal(pair.querySelectorAll('figure').length, 2, 'always renders two semantic figures');
    assert.equal(pair.dataset.mode, 'swipe', 'defaults to Swipe when both previews exist');
    const imgs = [...pair.querySelectorAll<HTMLImageElement>('img')];
    assert.equal(imgs.length, 2);
    assert.equal(imgs[0]!.src, IMG_BEFORE);
    assert.equal(imgs[1]!.src, IMG_AFTER);

    // Slider updates --compare-split CSS variable.
    const slider = pair.querySelector<HTMLInputElement>('.revision-history-compare-slider')!;
    assert.equal(slider.getAttribute('aria-label'), 'Before and after split');
    slider.value = '72';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    assert.equal(pair.style.getPropertyValue('--compare-split'), '72%');

    // Switch to Side by side and Hold before modes.
    const pairBtn = root.querySelector<HTMLButtonElement>('button[data-mode="pair"]')!;
    const holdBtn = root.querySelector<HTMLButtonElement>('button[data-mode="hold"]')!;
    pairBtn.click();
    assert.equal(pair.dataset.mode, 'pair');
    assert.equal(pairBtn.getAttribute('aria-pressed'), 'true');
    holdBtn.click();
    assert.equal(pair.dataset.mode, 'hold');
    const peekBtn = root.querySelector<HTMLButtonElement>('.revision-history-compare-peek')!;
    assert.equal(peekBtn.hidden, false);
    peekBtn.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    assert.equal(pair.dataset.peeking, 'true');
    peekBtn.dispatchEvent(new Event('pointerup', { bubbles: true }));
    assert.equal(pair.dataset.peeking, undefined);

    // Status text & privacy invariant: confidential values are NOT in DOM before opting in.
    assert.equal(root.querySelector('.revision-history-compare-status')?.textContent, '1 change found');
    assert.doesNotMatch(root.textContent ?? '', /old confidential text|unsaved secret text/);

    // Checking "Show changed values" reveals .compare-pair pre with values.
    const revealCheck = root.querySelector<HTMLInputElement>('.revision-history-compare-reveal input[type="checkbox"]')!;
    revealCheck.checked = true;
    revealCheck.dispatchEvent(new Event('change', { bubbles: true }));
    const pres = [...root.querySelectorAll('.compare-pair pre')].map(p => p.textContent);
    assert.ok(pres.some(text => text?.includes('unsaved secret text')));

    // Expand button uses Lolly data-tip (no native title) and opens modal cleaned up on dispose.
    const expandBtn = root.querySelector<HTMLButtonElement>('.revision-history-expand-btn')!;
    assert.equal(expandBtn.getAttribute('data-tip'), 'Open larger view');
    assert.equal(expandBtn.hasAttribute('title'), false);
    expandBtn.click();
    const modal = document.querySelector('dialog.revision-history-compare-modal');
    assert.ok(modal, 'expand opens larger comparison modal');
    assert.equal(modal.querySelectorAll('.revision-history-comparison-pair figure').length, 2);

    // Disposing cleans up both root and any open modal.
    dispose();
    assert.equal(document.querySelector('dialog.revision-history-compare-modal'), null, 'disposing closes the expanded modal');
  } finally {
    dispose();
    root.remove();
  }
});

test('missing preview defaults cleanly to side-by-side with calm placeholder', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const history = {
    read: async () => ({ __toolId: 'design', text: 'before' }),
    preview: async () => null,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:design:one', kind: 'state', label: 'Current creation' },
    content: { kind: 'structure', value: { __toolId: 'design', text: 'after' } },
  };
  const dispose = await mountHistoryComparison(root, history, entry, currentSource, controller.signal, {
    compareApi: fakeCompareApi,
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    const pair = root.querySelector<HTMLElement>('.revision-history-comparison-pair')!;
    assert.equal(pair.dataset.mode, 'pair');
    assert.equal(pair.querySelectorAll('figure').length, 2);
    assert.equal(pair.querySelectorAll('.revision-history-compare-empty').length, 2);
    assert.equal(root.querySelector('.revision-history-compare-modes'), null);
  } finally {
    dispose();
    root.remove();
  }
});
