// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import type { CompareAPI, ComparisonResult, ComparisonSource } from '@lolly-tools/core/host-v1';
import { compareSources } from '../../../../engine/src/compare.ts';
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
  milestone: 'Initial draft',
  at: '2026-09-10T10:00:00Z',
  reason: 'save',
  hash: 'fixture',
  bytes: 20,
  assetRefs: [],
};

const realCompareApi: CompareAPI = {
  async run(request, options): Promise<ComparisonResult> {
    return compareSources(request, options?.signal);
  },
};

test('a missing retained revision is unavailable and is never replaced by current state', async () => {
  const reads: string[] = [];
  await assert.rejects(historyComparisonSource({ read: async id => { reads.push(id); return null; } }, entry), /no longer available/);
  assert.deepEqual(reads, ['retained-id']);
});

test('visual compare wires live currentPreview, switches modes, expands modal via fragment, and keeps confidential names/values hidden until opted in (B1, M2, m1, m3)', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const history = {
    read: async () => ({
      __toolId: 'design',
      boxes: [{ id: 't1', kind: 'text', name: 'CONFIDENTIAL_LAYER', text: 'old confidential text' }],
    }),
    preview: async () => IMG_BEFORE,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:design:one', kind: 'state', label: 'Current creation' },
    content: {
      kind: 'structure',
      value: {
        __toolId: 'design',
        boxes: [{ id: 't1', kind: 'text', name: 'CONFIDENTIAL_LAYER', text: 'unsaved secret text' }],
      },
    },
  };
  let previewCalls = 0;

  const dispose = await mountHistoryComparison(root, history, entry, currentSource, controller.signal, {
    currentPreview: async () => { previewCalls++; return IMG_AFTER; },
    compareApi: realCompareApi,
  });

  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(previewCalls, 1, 'live currentPreview is invoked on Compare with current');

    const pair = root.querySelector<HTMLElement>('.revision-history-comparison-pair')!;
    assert.equal(pair.querySelectorAll('figure').length, 2, 'always renders two semantic figures');
    assert.equal(pair.dataset.mode, 'swipe', 'defaults to Swipe when both previews exist');
    const captions = [...pair.querySelectorAll('figcaption')].map(c => c.textContent);
    assert.deepEqual(captions, ['Before · Initial draft', 'After · Current']);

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

    // B1: confidential layer names AND text values are NOT in DOM before opting in.
    assert.equal(root.querySelector('.revision-history-compare-status')?.textContent, '1 change found');
    assert.doesNotMatch(root.textContent ?? '', /CONFIDENTIAL_LAYER|old confidential text|unsaved secret text/);

    // Checking "Show changed values" reveals .compare-pair pre with values.
    const revealCheck = root.querySelector<HTMLInputElement>('.revision-history-compare-reveal input[type="checkbox"]')!;
    revealCheck.checked = true;
    revealCheck.dispatchEvent(new Event('change', { bubbles: true }));
    const pres = [...root.querySelectorAll('.compare-pair pre')].map(p => p.textContent);
    assert.ok(pres.some(text => text?.includes('unsaved secret text')));

    // M2 + m1: Swap sides updates visible captions, keeps More details open, and restores focus to Swap sides.
    const advanced = root.querySelector<HTMLDetailsElement>('.revision-history-compare-advanced')!;
    advanced.open = true;
    const swapBtn = [...advanced.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === 'Swap sides')!;
    swapBtn.click();
    await new Promise<void>(resolve => setImmediate(resolve));
    const swappedCaptions = [...root.querySelectorAll('.revision-history-comparison-pair figcaption')].map(c => c.textContent);
    assert.deepEqual(swappedCaptions, ['Before · Current', 'After · Initial draft']);
    assert.equal(root.querySelector<HTMLDetailsElement>('.revision-history-compare-advanced')?.open, true, 'More details stays open after Swap sides');
    assert.equal(document.activeElement?.textContent, 'Swap sides', 'focus returns to Swap sides after re-render');

    // Expand button uses Lolly data-tip (no native title) and opens modal cleaned up on dispose.
    const expandBtn = root.querySelector<HTMLButtonElement>('.revision-history-expand-btn')!;
    assert.equal(expandBtn.getAttribute('data-tip'), 'Open larger view');
    assert.equal(expandBtn.hasAttribute('title'), false);
    expandBtn.click();
    const modal = document.querySelector('dialog.revision-history-compare-modal');
    assert.ok(modal, 'expand opens larger comparison modal');
    assert.equal(modal.querySelectorAll('.revision-history-comparison-pair figure').length, 2);
    assert.match(modal.querySelector('.revision-history-modal-subtitle')?.textContent ?? '', /Before · Current vs After · Initial draft/);

    dispose();
    assert.equal(document.querySelector('dialog.revision-history-compare-modal'), null, 'disposing closes the expanded modal');
  } finally {
    dispose();
    root.remove();
  }
});

test('M3: real compareSources on Design insertion before unchanged text box reports 1 change found and Added 1 shape', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const history = {
    read: async () => ({
      __toolId: 'design',
      boxes: [{ id: 'txt-1', kind: 'text', text: 'Unchanged headline', x: 100, y: 100 }],
    }),
    preview: async () => null,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:design:one', kind: 'state', label: 'Current creation' },
    content: {
      kind: 'structure',
      value: {
        __toolId: 'design',
        boxes: [
          { id: 'shp-1', kind: 'shape', x: 0, y: 0, w: 200, h: 200 },
          { id: 'txt-1', kind: 'text', text: 'Unchanged headline', x: 100, y: 100 },
        ],
      },
    },
  };
  const dispose = await mountHistoryComparison(root, history, entry, currentSource, controller.signal, {
    compareApi: realCompareApi,
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(root.querySelector('.revision-history-compare-status')?.textContent, '1 change found');
    const items = [...root.querySelectorAll('.revision-history-diff-item')].map(li => li.textContent);
    assert.deepEqual(items, ['Added 1 shape']);
    const alignCheck = root.querySelector<HTMLInputElement>('.revision-history-compare-advanced input[type="checkbox"]')!;
    assert.equal(alignCheck.checked, true, 'Match array items by unique id defaults on for Design snapshots');
  } finally {
    dispose();
    root.remove();
  }
});

test('M1: image decode error degrades cleanly to calm placeholder and side-by-side mode', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const history = {
    read: async () => ({ __toolId: 'design', text: 'before' }),
    preview: async () => IMG_BEFORE,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:design:one', kind: 'state', label: 'Current creation' },
    content: { kind: 'structure', value: { __toolId: 'design', text: 'after' } },
  };
  const dispose = await mountHistoryComparison(root, history, entry, currentSource, controller.signal, {
    currentPreview: async () => IMG_AFTER,
    compareApi: realCompareApi,
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    const pair = root.querySelector<HTMLElement>('.revision-history-comparison-pair')!;
    assert.equal(pair.dataset.mode, 'swipe');
    const img = pair.querySelector<HTMLImageElement>('img')!;
    img.dispatchEvent(new Event('error'));
    assert.equal(pair.dataset.mode, 'pair');
    assert.equal(pair.querySelector('.revision-history-compare-empty')?.textContent, 'Preview unavailable');
    assert.equal(root.querySelector<HTMLElement>('.revision-history-compare-modes')?.hidden, true);
  } finally {
    dispose();
    root.remove();
  }
});

test('M5: partial or truncated comparison renders warnings in both sidebar and expanded modal', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const history = {
    read: async () => ({ __toolId: 'design', text: 'a' }),
    preview: async () => IMG_BEFORE,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:design:one', kind: 'state', label: 'Current creation' },
    content: { kind: 'structure', value: { __toolId: 'design', text: 'b' } },
  };
  const partialApi: CompareAPI = {
    async run(request): Promise<ComparisonResult> {
      const base = compareSources(request);
      return { ...base, completeness: 'partial', detailsTruncated: true, limitations: ['Large binary fields omitted.'] };
    },
  };
  const dispose = await mountHistoryComparison(root, history, entry, currentSource, controller.signal, {
    currentPreview: async () => IMG_AFTER,
    compareApi: partialApi,
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    const sidebarWarnings = [...root.querySelectorAll('.revision-history-compare-warning')].map(el => el.textContent);
    assert.equal(sidebarWarnings.length, 2);
    assert.match(sidebarWarnings[0]!, /Only part of the comparison is shown/);
    assert.equal(sidebarWarnings[1], 'Large binary fields omitted.');

    root.querySelector<HTMLButtonElement>('.revision-history-expand-btn')!.click();
    const modal = document.querySelector('dialog.revision-history-compare-modal')!;
    const modalWarnings = [...modal.querySelectorAll('.revision-history-compare-warning')].map(el => el.textContent);
    assert.deepEqual(modalWarnings, sidebarWarnings);
  } finally {
    dispose();
    root.remove();
  }
});

test('M4: coarse-pointer media query appears after comparison rules so 44px targets are not overridden', () => {
  const cssPath = resolve(dirname(fileURLToPath(import.meta.url)), 'history-panel.css');
  const css = readFileSync(cssPath, 'utf8');
  const modeBtnIdx = css.indexOf('.revision-history-mode-btn {');
  const coarseIdx = css.lastIndexOf('@media (pointer: coarse)');
  assert.ok(modeBtnIdx > 0 && coarseIdx > modeBtnIdx, '@media (pointer: coarse) must come after .revision-history-mode-btn');
  const coarseBlock = css.slice(coarseIdx);
  for (const selector of ['.revision-history-mode-btn', '.revision-history-expand-btn', '.revision-history-compare-peek', '.revision-history-compare-modal-close']) {
    assert.ok(coarseBlock.includes(selector), `coarse-pointer block enforces touch target for ${selector}`);
  }
});

test('M2: two unnamed revisions saved 30 seconds apart disambiguate captions before and after Swap sides', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const revA: RevisionEntry = { ...entry, id: 'rev-1111', milestone: undefined, label: 'design', at: '2026-09-10T10:05:10Z' };
  const revB: RevisionEntry = { ...entry, id: 'rev-2222', milestone: undefined, label: 'design', at: '2026-09-10T10:05:40Z' };
  const history = {
    read: async (id: string) => ({ __toolId: 'design', text: id }),
    preview: async () => IMG_BEFORE,
  } as unknown as RevisionHistoryAPI;
  const dispose = await mountHistoryComparison(root, history, revA, revB, controller.signal, { compareApi: realCompareApi });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    const beforeSwap = [...root.querySelectorAll('.revision-history-comparison-pair figcaption')].map(c => c.textContent ?? '');
    assert.equal(beforeSwap.length, 2);
    const labelA = beforeSwap[0]!.replace(/^Before · /, '');
    const labelB = beforeSwap[1]!.replace(/^After · /, '');
    assert.notEqual(labelA, labelB, 'revisions 30s apart must have distinct labels');

    const swapBtn = [...root.querySelectorAll<HTMLButtonElement>('.revision-history-compare-advanced button')].find(b => b.textContent === 'Swap sides')!;
    swapBtn.click();
    await new Promise<void>(resolve => setImmediate(resolve));
    const afterSwap = [...root.querySelectorAll('.revision-history-comparison-pair figcaption')].map(c => c.textContent ?? '');
    assert.deepEqual(afterSwap, [`Before · ${labelB}`, `After · ${labelA}`]);
  } finally {
    dispose();
    root.remove();
  }
});

test('M3: 3d-studio subjects insertion before unchanged subject defaults to ID alignment and reports 1 change found', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const studioEntry: RevisionEntry = { ...entry, toolId: '3d-studio', slot: '3d-studio:one' };
  const history = {
    read: async () => ({
      __toolId: '3d-studio',
      subjects: [{ id: 'sub-1', name: 'Hero', x: 0 }],
    }),
    preview: async () => null,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:3d-studio:one', kind: 'state', label: 'Current creation' },
    content: {
      kind: 'structure',
      value: {
        __toolId: '3d-studio',
        subjects: [
          { id: 'sub-2', name: 'Light', x: 10 },
          { id: 'sub-1', name: 'Hero', x: 0 },
        ],
      },
    },
  };
  const dispose = await mountHistoryComparison(root, history, studioEntry, currentSource, controller.signal, { compareApi: realCompareApi });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(root.querySelector('.revision-history-compare-status')?.textContent, '1 change found');
    const alignCheck = root.querySelector<HTMLInputElement>('.revision-history-compare-advanced input[type="checkbox"]')!;
    assert.equal(alignCheck.checked, true);
  } finally {
    dispose();
    root.remove();
  }
});

test('Expand while Swap sides is in flight shows Comparing… then live-updates modal with post-swap summary', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const controller = new AbortController();
  const history = {
    read: async () => ({ __toolId: 'design', boxes: [{ id: 'b1', kind: 'shape', x: 0 }] }),
    preview: async () => IMG_BEFORE,
  } as unknown as RevisionHistoryAPI;
  const currentSource: ComparisonSource = {
    identity: { id: 'current:design:one', kind: 'state', label: 'Current creation' },
    content: {
      kind: 'structure',
      value: {
        __toolId: 'design',
        boxes: [
          { id: 'b1', kind: 'shape', x: 0 },
          { id: 'b2', kind: 'image', x: 10 },
        ],
      },
    },
  };
  let callCount = 0;
  let releaseSecond: ((value: ComparisonResult) => void) | undefined;
  const deferredApi: CompareAPI = {
    run(request) {
      callCount++;
      const computed = compareSources(request);
      if (callCount === 1) return Promise.resolve(computed);
      return new Promise<ComparisonResult>(resolve => { releaseSecond = () => resolve(computed); });
    },
  };
  const dispose = await mountHistoryComparison(root, history, entry, currentSource, controller.signal, {
    currentPreview: async () => IMG_AFTER,
    compareApi: deferredApi,
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual([...root.querySelectorAll('.revision-history-diff-item')].map(li => li.textContent), ['Added 1 image']);

    // Click Swap sides (second compare stays pending), then immediately click Expand.
    const swapBtn = [...root.querySelectorAll<HTMLButtonElement>('.revision-history-compare-advanced button')].find(b => b.textContent === 'Swap sides')!;
    swapBtn.click();
    root.querySelector<HTMLButtonElement>('.revision-history-expand-btn')!.click();

    const modal = document.querySelector('dialog.revision-history-compare-modal')!;
    assert.equal(modal.querySelector('.revision-history-compare-status')?.textContent, 'Comparing versions…');
    assert.equal(modal.querySelector('.revision-history-diff-item'), null, 'stale pre-swap summary must not appear');

    // Resolve the deferred post-swap comparison and confirm the open modal live-updates.
    releaseSecond!({} as ComparisonResult);
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(modal.querySelector('.revision-history-compare-status')?.textContent, '1 change found');
    assert.deepEqual([...modal.querySelectorAll('.revision-history-diff-item')].map(li => li.textContent), ['Removed 1 image']);
  } finally {
    dispose();
    root.remove();
  }
});
