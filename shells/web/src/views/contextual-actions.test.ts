// SPDX-License-Identifier: MPL-2.0
/**
 * Integration tests for Plan 424:
 *   - Progressive contextual controls (none / text / photo / mixed / utility)
 *   - Typing while shortcuts are active (never triggers command shortcuts)
 *   - Missing fonts, locked items, long translated labels
 *   - Saved expanded-controls preference + focus & canvas position restoration
 *   - Safe play (Try variations): zero preview writes, hold-to-compare &
 *     persistent Compare toggle, More like this after choosing a direction,
 *     remote revision change guard, Keep both named sibling, single-step Apply
 *     + Undo, and exact Cancel restoration
 *   - Local "How do I" command finder with highlight-control & honest reasons
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/contextual-actions.test.ts
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://lolly.tools/#/tool/design',
});
for (const key of [
  'window', 'document', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement',
  'HTMLTextAreaElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent',
  'FocusEvent', 'DOMParser', 'localStorage', 'sessionStorage', 'getComputedStyle',
] as const) {
  Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
}

class FakePointerEvent extends dom.window.MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  constructor(
    type: string,
    init: MouseEventInit & { pointerId?: number; pointerType?: string; isPrimary?: boolean } = {},
  ) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? 'mouse';
    this.isPrimary = init.isPrimary ?? true;
  }
}
Object.defineProperty(globalThis, 'PointerEvent', { value: FakePointerEvent, configurable: true, writable: true });
Object.defineProperty(dom.window, 'PointerEvent', { value: FakePointerEvent, configurable: true, writable: true });

const {
  CTX_BAR_COLLAPSED_KEY,
  CTX_BAR_DISMISSED_KEY,
  CTX_DETAILS_EXPANDED_KEY,
  mountContextualActions,
} = await import('./contextual-actions.ts');
const { createActionRegistry } = await import('../lib/action-registry.ts');
const {
  applyBoxPatch,
  createUtilityRuntimeBridge,
  effectiveLockedIds,
  mintUniqueBoxId,
  mountDesignContextualActions,
  mountUtilityContextualActions,
  readUtilityInputSnapshots,
} = await import('./tool/contextual-actions-mount.ts');

import type {
  ActionContext,
  CanvasPositionSnapshot,
  SelectedItemSnapshot,
} from '../lib/action-registry.ts';
import type { DesignCanvasPorts } from './design-ports.ts';
import type { Box } from './free-canvas-math.ts';
import type { VariationCandidate } from './try-variations.ts';

interface FakeDocItem extends SelectedItemSnapshot {
  weight?: number;
}

function createHarness(opts: {
  surface?: 'design' | 'utility';
  toolId?: string;
  toolName?: string;
  items?: FakeDocItem[];
  initialSelection?: string[];
  canEdit?: boolean;
  initialExpanded?: boolean;
} = {}) {
  document.body.innerHTML = '';
  localStorage.clear();
  sessionStorage.clear();
  if (opts.initialExpanded) localStorage.setItem(CTX_DETAILS_EXPANDED_KEY, '1');

  const stageEl = document.createElement('div');
  stageEl.className = 'tool-stage';
  document.body.appendChild(stageEl);

  let items: FakeDocItem[] = (opts.items ?? [
    { id: 'headline', kind: 'text', name: 'Summit Headline', text: 'Open Source Summit', fontSize: 48, color: '#0c322c' },
    { id: 'hero-photo', kind: 'image', name: 'Hero Photo', imageSrc: 'summit.jpg', fit: 'contain' },
  ]).map((item) => ({ ...item }));

  let selectionIds: string[] = [...(opts.initialSelection ?? [])];
  let revision = 'rev-1';
  let canvasPos: CanvasPositionSnapshot = { zoom: 1.25, panX: 40, panY: -20 };
  const undoStack: Array<{ items: FakeDocItem[]; revision: string }> = [];
  const calls: string[] = [];
  const previewLog: Array<{ candidateId: string | null; showingOriginal: boolean }> = [];
  let previewRestored = 0;
  let commitCount = 0;
  let saveCount = 0;
  const siblings: Array<{ name: string; candidate: VariationCandidate }> = [];

  const pushUndo = (): void => {
    undoStack.push({
      items: items.map((item) => ({ ...item })),
      revision,
    });
  };

  const undo = (): void => {
    const prev = undoStack.pop();
    if (!prev) return;
    items = prev.items.map((item) => ({ ...item }));
    revision = prev.revision;
    calls.push('undo');
    handle.sync();
  };

  const getContext = (): ActionContext => ({
    toolId: opts.toolId ?? (opts.surface === 'utility' ? 'qr-code' : 'design'),
    toolName: opts.toolName ?? (opts.surface === 'utility' ? 'QR Code' : 'Summit Poster'),
    surface: opts.surface ?? 'design',
    revision,
    currentRevision: () => revision,
    selection: items.filter((item) => selectionIds.includes(item.id)),
    canUndo: undoStack.length > 0,
    canRedo: false,
    canEdit: opts.canEdit ?? true,
    getCanvasPosition: () => ({ ...canvasPos }),
    restoreCanvasPosition: (pos) => {
      canvasPos = { ...pos };
      calls.push(`restoreCanvas:${pos.zoom ?? ''}:${pos.panX ?? ''}:${pos.panY ?? ''}`);
    },
    commands: {
      exportPiece: () => { calls.push('export'); },
      fitAll: () => { calls.push('fitAll'); },
      fitSelection: () => { calls.push('fitSelection'); },
      undo,
      editWords: (ids) => { calls.push(`editWords:${ids.join(',')}`); },
      changeTextSize: (ids) => { calls.push(`changeTextSize:${ids.join(',')}`); },
      changeTextColor: (ids) => { calls.push(`changeTextColor:${ids.join(',')}`); },
      replacePhoto: (ids) => { calls.push(`replacePhoto:${ids.join(',')}`); },
      cropPhoto: (ids) => { calls.push(`cropPhoto:${ids.join(',')}`); },
      fitPhoto: (ids, mode) => { calls.push(`fitPhoto:${ids.join(',')}:${mode ?? ''}`); },
      duplicateSelection: (ids) => { calls.push(`duplicate:${ids.join(',')}`); },
      alignSelection: (ids) => { calls.push(`align:${ids.join(',')}`); },
      openInspector: (section) => { calls.push(`inspector:${section ?? ''}`); },
    },
  });

  const handle = mountContextualActions({
    stageEl,
    guidedShare: async ctx => { calls.push("guided:" + ctx.selection.map(item => item.id).join(",")); },
    getContext,
    getRevision: () => revision,
    preview: {
      show(cand, showingOriginal) {
        previewLog.push({ candidateId: cand?.id ?? null, showingOriginal });
      },
      restore() {
        previewRestored += 1;
      },
    },
    onCommitVariation(candidate) {
      pushUndo();
      commitCount += 1;
      saveCount += 1;
      const boxPatches = candidate.patch.boxPatches ?? {};
      items = items.map((item) => {
        const patch = boxPatches[item.id];
        if (!patch) return item;
        return {
          ...item,
          ...(typeof patch.fontSize === 'number' ? { fontSize: patch.fontSize } : {}),
          ...(typeof patch.color === 'string' ? { color: patch.color } : {}),
          ...(typeof patch.weight === 'number' ? { weight: patch.weight } : {}),
          ...(patch.fit === 'cover' || patch.fit === 'contain' || patch.fit === 'fill' ? { fit: patch.fit } : {}),
        };
      });
      revision = `rev-${commitCount + 1}`;
      calls.push(`commit:${candidate.id}`);
      return true;
    },
    onKeepBothVariation(candidate, siblingName) {
      pushUndo();
      commitCount += 1;
      saveCount += 1;
      siblings.push({ name: siblingName, candidate });
      const orig = items.find((item) => selectionIds.includes(item.id));
      const patch = orig ? candidate.patch.boxPatches?.[orig.id] : undefined;
      items = [
        ...items,
        {
          ...(orig ?? { id: 'piece', kind: 'box' }),
          id: `sibling-${siblings.length}`,
          name: siblingName,
          locked: false,
          ...(typeof patch?.fontSize === 'number' ? { fontSize: patch.fontSize } : {}),
          ...(typeof patch?.color === 'string' ? { color: patch.color } : {}),
        },
      ];
      revision = `rev-sibling-${siblings.length}`;
      calls.push(`keepBoth:${siblingName}`);
      return true;
    },
    onRestoreSelection(ids) {
      selectionIds = [...ids];
      calls.push(`restoreSel:${ids.join(',')}`);
    },
  });

  return {
    stageEl,
    handle,
    calls,
    previewLog,
    siblings,
    get items() { return items; },
    get selectionIds() { return selectionIds; },
    get revision() { return revision; },
    get canvasPos() { return canvasPos; },
    get commitCount() { return commitCount; },
    get saveCount() { return saveCount; },
    get previewRestored() { return previewRestored; },
    get undoDepth() { return undoStack.length; },
    setSelection(ids: string[]) { selectionIds = [...ids]; handle.sync(); },
    setRevision(next: string) { revision = next; },
    setCanvasPos(pos: CanvasPositionSnapshot) { canvasPos = { ...pos }; },
    undo,
  };
}

test('progressive contextual controls adapt to none, text, photo, mixed selection, and a second utility tool', () => {
  const h = createHarness({ initialSelection: [] });

  // 1. Nothing selected: piece identity + primary Export action + Fit piece
  assert.equal(h.handle.el.getAttribute('data-ctx-scope'), 'none');
  assert.equal(h.handle.el.querySelector('[data-ctx-title]')?.textContent, 'Summit Poster');
  assert.ok(h.handle.el.querySelector('[data-ctx-action="piece-export"]'));
  assert.equal(h.handle.el.querySelector('[data-ctx-action="text-edit-words"]'), null);
  assert.equal(h.handle.el.querySelector('[data-ctx-action="photo-replace"]'), null);

  // 2. Select text: Words, Size, Colour appear directly
  h.setSelection(['headline']);
  assert.equal(h.handle.el.getAttribute('data-ctx-scope'), 'text');
  assert.ok(h.handle.el.querySelector('[data-ctx-action="text-edit-words"]'));
  assert.ok(h.handle.el.querySelector('[data-ctx-action="text-size"]'));
  assert.ok(h.handle.el.querySelector('[data-ctx-action="text-colour"]'));
  assert.equal(h.handle.el.querySelector('[data-ctx-action="photo-replace"]'), null);
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="text-colour"]')?.click();
  assert.ok(h.calls.includes('changeTextColor:headline'));

  // 3. Select photo: Replace, Crop, Fit appear directly
  h.setSelection(['hero-photo']);
  assert.equal(h.handle.el.getAttribute('data-ctx-scope'), 'photo');
  assert.ok(h.handle.el.querySelector('[data-ctx-action="photo-replace"]'));
  assert.ok(h.handle.el.querySelector('[data-ctx-action="photo-crop"]'));
  assert.ok(h.handle.el.querySelector('[data-ctx-action="photo-fit"]'));
  assert.equal(h.handle.el.querySelector('[data-ctx-action="text-colour"]'), null);
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="photo-fit"]')?.click();
  assert.ok(h.calls.includes('fitPhoto:hero-photo:cover'));

  // 4. Conflicting mixed selection (text + photo): withholds conflicting single-kind controls honestly
  h.setSelection(['headline', 'hero-photo']);
  assert.equal(h.handle.el.getAttribute('data-ctx-scope'), 'selection');
  assert.equal(h.handle.el.querySelector('[data-ctx-action="text-edit-words"]'), null);
  assert.equal(h.handle.el.querySelector('[data-ctx-action="photo-replace"]'), null);
  assert.ok(h.handle.el.querySelector('[data-ctx-action="selection-duplicate"]'));
  const notice = h.handle.el.querySelector<HTMLElement>('[data-ctx-notice]');
  assert.equal(notice?.hidden, false);
  assert.match(notice?.textContent ?? '', /Mixed selection/i);
  h.handle.destroy();

  // 5. Same gestures on a second tool (simple utility: QR Code)
  const stage2 = document.createElement('div');
  document.body.appendChild(stage2);
  let exported = 0;
  const utilHandle = mountUtilityContextualActions({
    stageEl: stage2,
    toolId: 'qr-code',
    toolName: 'QR Code',
    getRevision: () => 'qr-1',
    canUndo: () => false,
    undo: () => {},
    exportPiece: () => { exported += 1; },
  });
  assert.equal(utilHandle.el.getAttribute('data-ctx-scope'), 'utility');
  assert.equal(utilHandle.el.querySelector('[data-ctx-title]')?.textContent, 'QR Code');
  utilHandle.el.querySelector<HTMLButtonElement>('[data-ctx-action="piece-export"]')?.click();
  assert.equal(exported, 1);
  // Same Try and How do I gestures exist in the second tool
  assert.ok(utilHandle.el.querySelector('[data-ctx-action="safe-play-try"]'));
  assert.ok(utilHandle.el.querySelector('[data-ctx-action="how-do-i"]'));
  assert.ok(utilHandle.el.querySelector('[data-ctx-expand]'));
  utilHandle.destroy();
});

test('typing while shortcuts are active never triggers command shortcuts, while expert chords pass through', () => {
  const h = createHarness({ initialSelection: ['headline'] });

  const textInput = document.createElement('input');
  textInput.type = 'text';
  const textarea = document.createElement('textarea');
  const editable = document.createElement('div');
  editable.setAttribute('contenteditable', 'true');
  h.stageEl.append(textInput, textarea, editable);

  // Typing Alt+/ inside input, textarea, or contenteditable must NOT open How do I
  for (const field of [textInput, textarea, editable]) {
    field.focus();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', altKey: true, bubbles: true, cancelable: true }));
    assert.equal(h.handle.howDoI.isOpen(), false, 'typing Alt+/ inside a field must not open How do I');
  }

  // Bare '?' must NOT hijack Design's own shortcuts sheet
  const expandBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-expand]')!;
  expandBtn.focus();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true, cancelable: true }));
  assert.equal(h.handle.howDoI.isOpen(), false, 'bare "?" stays free for Design shortcuts sheet');

  // Pressing Alt+/ outside typing fields opens How do I via the shared ActionRegistry shortcut
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', altKey: true, bubbles: true, cancelable: true }));
  assert.equal(h.handle.howDoI.isOpen(), true);

  // Pressing Alt+. outside typing fields toggles More controls via the shared ActionRegistry shortcut
  h.handle.howDoI.close(true);
  assert.equal(h.handle.isDetailsExpanded(), false);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '.', code: 'Period', altKey: true, bubbles: true, cancelable: true }));
  assert.equal(h.handle.isDetailsExpanded(), true, 'Alt+. executes shared more-controls record');
  h.handle.setDetailsExpanded(false, { restoreFocus: false, persist: false });

  // Reopen How do I and verify typing inside search box never leaks bare canvas keys to window
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', altKey: true, bubbles: true, cancelable: true }));
  let leakedToWindow = 0;
  const onWinKey = (e: KeyboardEvent): void => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey) leakedToWindow += 1;
  };
  window.addEventListener('keydown', onWinKey);
  const hdiInput = h.handle.howDoI.el.querySelector<HTMLInputElement>('[data-hdi-input]')!;
  hdiInput.focus();
  hdiInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true, cancelable: true }));
  hdiInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
  assert.equal(leakedToWindow, 0, 'typing in How do I must not trigger bare window/canvas shortcuts');

  // Expert keyboard shortcut (Alt+3 / Cmd+Z) still propagates past contextual bar to window
  let expertChordSeen = 0;
  const onExpert = (e: KeyboardEvent): void => {
    if ((e.altKey && e.code === 'Digit3') || (e.metaKey && e.key === 'z')) expertChordSeen += 1;
  };
  window.addEventListener('keydown', onExpert);
  expandBtn.focus();
  expandBtn.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', altKey: true, bubbles: true }));
  expandBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true }));
  assert.equal(expertChordSeen, 2, 'expert keyboard shortcuts must remain intact');

  window.removeEventListener('keydown', onWinKey);
  window.removeEventListener('keydown', onExpert);
  h.handle.destroy();
});

test('missing fonts and locked items never hide required warnings or bypass locks', async () => {
  const h = createHarness({
    items: [
      {
        id: 'locked-headline',
        kind: 'text',
        name: 'Approved Legal Line',
        text: 'All rights reserved',
        fontSize: 32,
        fontFamily: 'Brand Serif Pro',
        fontMissing: true,
        locked: true,
      },
    ],
    initialSelection: ['locked-headline'],
    initialExpanded: false,
  });

  // Even with details collapsed, BOTH missing font and lock warnings are visible
  assert.equal(h.handle.isDetailsExpanded(), false);
  const warningsEl = h.handle.el.querySelector<HTMLElement>('[data-ctx-warnings]')!;
  assert.equal(warningsEl.hidden, false);
  assert.match(warningsEl.textContent ?? '', /Approved Legal Line.*locked/i);
  assert.match(warningsEl.textContent ?? '', /Brand Serif Pro.*missing/i);

  // Clicking Colour on a locked item refuses execution and never mutates
  const colourBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="text-colour"]')!;
  assert.equal(colourBtn.getAttribute('aria-disabled'), 'true');
  colourBtn.click();
  await Promise.resolve();
  assert.equal(h.calls.filter((c) => c.startsWith('changeTextColor')).length, 0);

  // Opening Try variations on a locked item shows warnings and blocks Apply (never bypasses lock)
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  assert.equal(h.handle.tryVariations.isOpen(), true);
  const firstCard = h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')!;
  firstCard.click();
  const applyBtn = h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')!;
  assert.equal(applyBtn.disabled, true, 'Apply must be disabled on locked items');
  applyBtn.click();
  assert.equal(h.commitCount, 0, 'locked item cannot be overwritten via Try Apply');

  // Keep both IS allowed so the person can make an editable sibling copy without bypassing the lock on the original
  const keepBothBtn = h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-keep-both]')!;
  assert.equal(keepBothBtn.disabled, false);
  keepBothBtn.click();
  await Promise.resolve();
  assert.equal(h.siblings.length, 1);
  assert.equal(h.items[0]?.locked, true, 'original locked item remains untouched and locked');

  h.handle.destroy();
});

test('expanded controls persist per user preference and closing restores focus and canvas position', () => {
  const h = createHarness({ initialSelection: ['headline'], initialExpanded: false });
  const expandBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-expand]')!;
  const detailsEl = h.handle.el.querySelector<HTMLElement>('[data-ctx-details]')!;

  assert.equal(detailsEl.hidden, true);
  expandBtn.focus();
  expandBtn.click();
  assert.equal(h.handle.isDetailsExpanded(), true);
  assert.equal(detailsEl.hidden, false);
  assert.equal(localStorage.getItem(CTX_DETAILS_EXPANDED_KEY), '1');

  // Simulate canvas moving while inspecting production controls
  h.setCanvasPos({ zoom: 2.0, panX: 180, panY: 95 });

  // Focus a detail control and press Escape to close: restores both focus and exact canvas position
  const detailBtn = detailsEl.querySelector<HTMLButtonElement>('[data-ctx-action="selection-align"]')!;
  detailBtn.focus();
  detailBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(h.handle.isDetailsExpanded(), false);
  assert.equal(detailsEl.hidden, true);
  assert.equal(document.activeElement, expandBtn, 'closing details restores focus to originating trigger');
  assert.deepEqual(h.canvasPos, { zoom: 1.25, panX: 40, panY: -20 }, 'closing details restores canvas position');
  h.handle.destroy();

  // Preference persists across remount when saved expanded
  const h2 = createHarness({ initialSelection: ['headline'], initialExpanded: true });
  assert.equal(h2.handle.isDetailsExpanded(), true);
  assert.equal(h2.handle.el.querySelector<HTMLElement>('[data-ctx-details]')?.hidden, false);
  h2.handle.destroy();
});

test('Try variations: zero preview writes, hold & toggle Compare, More like this, remote-change guard, Apply+Undo, Keep both, and Cancel', async () => {
  const h = createHarness({ initialSelection: ['headline'] });
  const tryBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')!;
  tryBtn.focus();
  tryBtn.click();

  const tv = h.handle.tryVariations;
  assert.equal(tv.isOpen(), true);
  assert.equal(tv.candidates().length, 3, 'shows up to 3 genuine alternatives');

  // More like this is hidden until a direction is chosen
  const moreLikeBtn = tv.el.querySelector<HTMLButtonElement>('[data-try-more-like]')!;
  assert.equal(moreLikeBtn.hidden, true);

  // Pick alternative 1 -> previews in disposable view with ZERO writes
  const cards = [...tv.el.querySelectorAll<HTMLButtonElement>('[data-try-card]')];
  assert.equal(cards.length, 3);
  cards[0]!.click();
  assert.equal(moreLikeBtn.hidden, false, 'More like this appears once a direction is chosen');
  assert.equal(moreLikeBtn.disabled, false);
  assert.equal(h.commitCount, 0, 'zero writes while selecting a variation');
  assert.equal(h.saveCount, 0, 'zero saves while previewing');
  assert.equal(h.previewLog.at(-1)?.showingOriginal, false);

  const active = () => [...tv.el.querySelectorAll('[data-try-card][aria-pressed="true"]')];
  assert.deepEqual(active(), [cards[0]]);
  cards[2]!.click();
  assert.deepEqual(active(), [cards[2]]);
  assert.equal(tv.el.querySelector('[data-play-state="focused"]'), null);
  cards[2]!.click();
  assert.deepEqual(active(), []);
  assert.equal(tv.selectedCandidate(), null);
  assert.equal(h.previewLog.at(-1)?.showingOriginal, true);
  assert.equal(moreLikeBtn.hidden, true);
  assert.equal(tv.el.querySelector<HTMLButtonElement>('[data-try-apply]')!.disabled, true);
  assert.equal(tv.el.querySelector('[data-try-cancel]')?.nextElementSibling, tv.el.querySelector('[data-try-apply]'));
  assert.equal(h.commitCount, 0);
  cards[1]!.click();
  document.body.click();
  assert.deepEqual(active(), []);
  assert.equal(h.previewLog.at(-1)?.showingOriginal, true);
  cards[0]!.click();
  assert.equal(tv.el.querySelector('[data-try-status]')?.textContent, '');

  // Persistent Compare toggle switches to original and stays toggled
  const toggleBtn = tv.el.querySelector<HTMLButtonElement>('[data-try-compare-toggle]')!;
  toggleBtn.click();
  assert.equal(tv.isComparing(), true);
  assert.equal(toggleBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(h.previewLog.at(-1)?.showingOriginal, true);
  toggleBtn.click();
  assert.equal(tv.isComparing(), false);
  assert.equal(toggleBtn.getAttribute('aria-pressed'), 'false');

  // A long press compares until release. Its click must not latch the toggle.
  const holdBtn = toggleBtn;
  holdBtn.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, button: 0 }));
  await new Promise(resolve => setTimeout(resolve, 330));
  assert.equal(tv.isComparing(), true);
  assert.equal(h.previewLog.at(-1)?.showingOriginal, true);
  holdBtn.dispatchEvent(new FakePointerEvent('pointerup', { bubbles: true, button: 0 }));
  holdBtn.click();
  assert.equal(tv.isComparing(), false);
  assert.equal(h.previewLog.at(-1)?.showingOriginal, false);

  // Click More like this -> deterministic refinements in chosen direction, still ZERO writes
  const beforeIds = tv.candidates().map((c) => c.id);
  moreLikeBtn.click();
  const afterIds = tv.candidates().map((c) => c.id);
  assert.equal(afterIds.length, 3);
  assert.notDeepEqual(afterIds, beforeIds);
  assert.equal(h.commitCount, 0, 'More like this still makes zero writes to saved work');
  assert.equal(h.saveCount, 0);

  // Remote change during compare blocks silent Apply and offers Refresh
  h.setRevision('rev-remote-99');
  tv.notifyRevisionChange('rev-remote-99');
  assert.equal(tv.hasRemoteChange(), true);
  const applyBtn = tv.el.querySelector<HTMLButtonElement>('[data-try-apply]')!;
  const refreshBtn = tv.el.querySelector<HTMLButtonElement>('[data-try-refresh]')!;
  assert.equal(applyBtn.disabled, true, 'Apply blocked after remote revision change');
  assert.equal(refreshBtn.hidden, false, 'Refresh offered after remote revision change');
  assert.match(tv.el.querySelector('[data-try-alerts]')?.textContent ?? '', /changed elsewhere/i);
  applyBtn.click();
  assert.equal(h.commitCount, 0, 'blocked Apply never overwrites remote changes');

  // Cancel restores exact prior selection, undo state, focus, and canvas position with zero writes
  h.setCanvasPos({ zoom: 3.0, panX: 999, panY: 999 });
  tv.el.querySelector<HTMLButtonElement>('[data-try-cancel]')!.click();
  assert.equal(tv.isOpen(), false);
  assert.equal(h.commitCount, 0);
  assert.equal(h.undoDepth, 0, 'undo stack untouched on Cancel');
  assert.deepEqual(h.selectionIds, ['headline'], 'prior selection restored');
  assert.deepEqual(h.canvasPos, { zoom: 1.25, panX: 40, panY: -20 }, 'prior canvas position restored');
  assert.equal(document.activeElement, tryBtn, 'prior focus restored');

  // Reopen, pick variation, Apply commits ONCE through normal undo history, and Undo restores exact prior state
  const origFontSize = h.items[0]!.fontSize;
  tryBtn.click();
  tv.el.querySelector<HTMLButtonElement>('[data-try-card]')!.click();
  tv.el.querySelector<HTMLButtonElement>('[data-try-apply]')!.click();
  await Promise.resolve();
  assert.equal(tv.isOpen(), false);
  assert.equal(h.commitCount, 1, 'Apply commits exactly once');
  assert.equal(h.undoDepth, 1, 'Apply records one undo step');
  assert.notEqual(h.items[0]!.fontSize, origFontSize, 'variation applied to document');

  h.undo();
  assert.equal(h.items[0]!.fontSize, origFontSize, 'Undo cleanly restores exact prior state after committing one variation');
  assert.equal(h.undoDepth, 0);

  // Reopen, pick variation, Keep both creates a named sibling while keeping original intact
  const originalBeforeSibling = { ...h.items[0]! };
  tryBtn.click();
  const chosenCard = tv.el.querySelector<HTMLButtonElement>('[data-try-card]')!;
  chosenCard.click();
  const chosenLabel = tv.selectedCandidate()!.label;
  tv.el.querySelector<HTMLButtonElement>('[data-try-keep-both]')!.click();
  await Promise.resolve();
  assert.equal(h.siblings.length, 1);
  assert.equal(h.siblings[0]!.name, `Summit Headline (${chosenLabel})`);
  assert.deepEqual(h.items[0], originalBeforeSibling, 'original item stays untouched when keeping both');
  assert.ok(h.items.some((item) => item.name === `Summit Headline (${chosenLabel})`));

  h.handle.destroy();
});

test('local "How do I" finder matches phrases, highlights live controls, and explains unavailability honestly', () => {
  const h = createHarness({ initialSelection: [] });

  // Open How do I via button
  const helpBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="how-do-i"]')!;
  helpBtn.focus();
  helpBtn.click();
  assert.equal(h.handle.howDoI.isOpen(), true);

  const input = h.handle.howDoI.el.querySelector<HTMLInputElement>('[data-hdi-input]')!;

  // 1. "make this fit" matches Fit piece to view, shows effect, and highlights its live control
  input.value = 'make this fit';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const fitRow = h.handle.howDoI.el.querySelector<HTMLElement>('[data-hdi-item="piece-fit"]');
  assert.ok(fitRow, 'matches piece-fit for "make this fit"');
  assert.match(fitRow.querySelector('[data-hdi-effect]')?.textContent ?? '', /whole piece/i);
  fitRow.querySelector<HTMLButtonElement>('[data-hdi-highlight="piece-fit"]')?.click();
  const liveFitBtn = h.handle.el.querySelector<HTMLElement>('[data-ctx-action="piece-fit"]')!;
  assert.equal(liveFitBtn.getAttribute('data-ctx-highlight'), '1', 'highlights live control in DOM');

  // 2. "replace photo" while nothing is selected shows honest unavailability reason
  input.value = 'replace photo';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const replaceRow = h.handle.howDoI.el.querySelector<HTMLElement>('[data-hdi-item="photo-replace"]');
  assert.ok(replaceRow, 'matches photo-replace even when unavailable');
  assert.equal(replaceRow.getAttribute('data-hdi-unavailable'), '1');
  assert.match(replaceRow.querySelector('[data-hdi-reason]')?.textContent ?? '', /select a photo/i);
  assert.equal(replaceRow.querySelector('[data-hdi-run]')?.getAttribute('aria-disabled'), 'true');

  // 3. Highlighting a detail-tier command auto-expands More controls so the control is reachable
  h.setSelection(['headline']);
  input.value = 'align';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const alignRow = h.handle.howDoI.el.querySelector<HTMLElement>('[data-hdi-item="selection-align"]');
  assert.ok(alignRow);
  alignRow.querySelector<HTMLButtonElement>('[data-hdi-highlight="selection-align"]')?.click();
  assert.equal(h.handle.isDetailsExpanded(), true, 'highlighting a detail control reveals it');
  assert.equal(
    h.handle.el.querySelector('[data-ctx-action="selection-align"]')?.getAttribute('data-ctx-highlight'),
    '1',
  );

  // 4. Escape closes How do I and restores focus to trigger
  h.handle.howDoI.el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(h.handle.howDoI.isOpen(), false);
  assert.equal(document.activeElement, helpBtn);

  h.handle.destroy();
});

test('long translated labels render cleanly without losing accessible names or throwing', () => {
  const longGermanLabel = 'Veranstaltungsplakat-Überschrift für die internationale Open-Source-Gemeinschaftskonferenz 2026';
  const longActionLabel = 'Ausgewählte Typografie-Einstellungen und Farbkontraste direkt im Entwurf anpassen';

  const registry = createActionRegistry();
  registry.register({
    id: 'long-i18n-action',
    scope: 'text',
    label: longActionLabel,
    effect: 'Zeigt lange übersetzte Beschriftungen vollständig ohne abgeschnittene Steuerelemente an.',
    group: 'contextual',
    keywords: ['typografie', 'farbkontraste', 'entwurf'],
    phrases: ['typografie anpassen'],
    undoSemantics: 'non-mutating',
    availability: () => ({ available: true }),
    run: () => ({ applied: true }),
  });

  document.body.innerHTML = '';
  const stageEl = document.createElement('div');
  document.body.appendChild(stageEl);

  const handle = mountContextualActions({
    stageEl,
    registry,
    getContext: () => ({
      toolId: 'design',
      toolName: longGermanLabel,
      surface: 'design',
      revision: 'rev-i18n',
      selection: [{ id: 't1', kind: 'text', name: longGermanLabel, text: longGermanLabel, fontSize: 44 }],
      commands: {
        exportPiece: () => {},
        editWords: () => {},
        changeTextSize: () => {},
        changeTextColor: () => {},
      },
    }),
  });

  assert.equal(handle.el.querySelector('[data-ctx-title]')?.textContent, longGermanLabel);
  const longBtn = handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="long-i18n-action"]')!;
  assert.ok(longBtn);
  assert.equal(longBtn.getAttribute('aria-label'), longActionLabel);
  assert.equal(longBtn.textContent, longActionLabel);

  // Diacritic folding in local How do I matches "typografie" cleanly
  const matches = handle.howDoI.search('typografie anpassen');
  assert.equal(matches[0]?.record.id, 'long-i18n-action');
  handle.destroy();
});

test('mountDesignContextualActions bridges DesignCanvasPorts with disposable DOM preview and single-step commit', async () => {
  document.body.innerHTML = '';
  localStorage.clear();
  const stageEl = document.createElement('div');
  const canvasEl = document.createElement('div');
  const boxEl = document.createElement('div');
  boxEl.setAttribute('data-box-id', 'b1');
  const textEl = document.createElement('div');
  textEl.className = 'lolly-box-text';
  textEl.style.fontSize = '40px';
  textEl.style.color = '#0c322c';
  boxEl.appendChild(textEl);
  canvasEl.appendChild(boxEl);
  stageEl.appendChild(canvasEl);
  document.body.appendChild(stageEl);

  let boxes: Box[] = [
    { id: 'b1', kind: 'text', name: 'Headline', text: 'Hello', fontSize: 40, fg: '#0c322c', x: 20, y: 20 },
  ];
  let sel = ['b1'];
  const selListeners = new Set<(ids: string[]) => void>();
  const modelListeners = new Set<() => void>();
  let commits = 0;

  const fakeDesign: DesignCanvasPorts = {
    selection: {
      get: () => sel,
      set: (ids: string[]) => {
        sel = [...ids];
        for (const cb of selListeners) cb(sel);
      },
      onChange: (cb: (ids: string[]) => void) => {
        selListeners.add(cb);
        return () => { selListeners.delete(cb); };
      },
    },
    artboard: {
      active: () => '',
      focus: () => {},
      onChange: () => () => {},
    },
    thumb: () => document.createElement('div'),
    model: {
      blockId: 'boxes',
      cfg: { idField: 'id', kindField: 'kind', xField: 'x', yField: 'y', wField: 'w', hField: 'h', rotationField: 'rot', textColorField: 'fg', fontSizeField: 'fontSize' } as DesignCanvasPorts['model']['cfg'],
      frame: null,
      getBoxes: () => boxes,
      commit: (next: Box[]) => {
        commits += 1;
        boxes = next;
        for (const cb of modelListeners) cb();
      },
      setField: (ids: string[], field: string, value: unknown) => {
        commits += 1;
        boxes = boxes.map((b) => (ids.includes(String(b.id)) ? { ...b, [field]: value } as Box : b));
        for (const cb of modelListeners) cb();
      },
      subscribe: (cb: () => void) => {
        modelListeners.add(cb);
        return () => { modelListeners.delete(cb); };
      },
      getInput: () => undefined,
      setInput: () => {},
    },
    navigatorActions: {
      duplicateFrame: () => {},
      deleteFrame: () => {},
      addArtboardAfter: () => {},
    },
    inspectorActions: {
      pickImage: () => {},
      openGradient: () => {},
      arrange: () => {},
      openTimeline: () => {},
      openStudio: () => {},
    },
    fonts: { options: () => [], weights: () => [] },
    fields: [],
    activeFrameId: () => '',
    activeFrameRect: () => null,
    contentRect: () => null,
    selectionRect: () => null,
    openLollyMenu: () => {},
    toggleTimeline: () => {},
    isTimelineOpen: () => false,
    toggleFramesPanel: () => {},
    isFramesPanelOpen: () => false,
    setColumnWidths: () => {},
    setInspector: () => {},
  };

  const handle = mountDesignContextualActions({
    stageEl,
    canvasEl,
    toolId: 'design',
    toolName: 'Lolly Design',
    design: fakeDesign,
    canUndo: () => commits > 0,
    canRedo: () => false,
    undo: () => {},
    redo: () => {},
    fitAll: () => {},
    fitSelection: () => {},
    exportSheet: () => {},
    openInspector: () => {},
  });

  // Preview via Try variations mutates live DOM style ONLY, zero commits
  handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  assert.equal(commits, 0, 'preview makes zero model commits');
  assert.notEqual(textEl.style.fontSize, '40px', 'disposable DOM style preview updates live element');

  // Cancel restores exact DOM style attribute with zero commits
  handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-cancel]')?.click();
  assert.equal(commits, 0);
  assert.equal(textEl.style.fontSize, '40px', 'DOM style restored byte-for-byte on cancel');

  // Apply commits once to model
  handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')?.click();
  await Promise.resolve();
  assert.equal(commits, 1, 'Apply commits once through Design model port');
  assert.notEqual(boxes[0]!.fontSize, 40);

  handle.destroy();
});

test('regressions #1-#11: inherited group locks, photo imgpos/imageFraming parity, unique ULIDs, remote-safe Keep both, async missing fonts, radiogroup focus/arrows, selection order, utility inputs, and timeline reserve CSS', async () => {
  // ── #11: contextual-actions.css clears --stage-reserve-bottom so timeline, top .fc-ctxbar, and composed bar stay unobstructed ──
  const cssPath = join(dirname(fileURLToPath(import.meta.url)), '../styles/parts/contextual-actions.css');
  const cssText = readFileSync(cssPath, 'utf8');
  assert.match(cssText, /--ctx-clear-bottom:[^;]*--stage-reserve-bottom/, 'the bottom clearance includes --stage-reserve-bottom');
  assert.match(cssText, /\.ctx-bar\s*\{[^}]*bottom:[^;]*--ctx-clear-bottom/s, '.ctx-bar stands above the bottom clearance');
  assert.match(cssText, /\.ctx-try,\s*\.ctx-hdi\s*\{[^}]*bottom:[^;]*--ctx-clear-bottom/s, 'Try and How do I stand above the bottom clearance');

  // ── #4: ULID minting never collides after deletions ──
  const existing = new Set(['b1', 'b2']);
  const id1 = mintUniqueBoxId(existing);
  existing.add(id1);
  const id2 = mintUniqueBoxId(existing);
  assert.notEqual(id1, id2);
  assert.ok(!id1.includes('copy-2'));

  // ── #1, #2, #3, #4, #5, #6, #8, #9 on Design mount bridge ──
  document.body.innerHTML = '';
  localStorage.clear();
  const stageEl = document.createElement('div');
  const canvasEl = document.createElement('div');
  const photoBoxEl = document.createElement('div');
  photoBoxEl.setAttribute('data-box-id', 'photo-1');
  const imgEl = document.createElement('img');
  photoBoxEl.appendChild(imgEl);
  canvasEl.appendChild(photoBoxEl);
  stageEl.appendChild(canvasEl);
  document.body.appendChild(stageEl);

  let boxes: Box[] = [
    { id: 'grp-locked', kind: 'group', name: 'Locked Group', locked: true },
    { id: 'child-text', kind: 'text', name: 'Grouped Headline', group: 'grp-locked', text: 'Protected', fontSize: 44, font: 'MissingBrandSans', fg: '#0c322c', x: 10, y: 10 },
    { id: 'free-text', kind: 'text', name: 'Unlocked Note', text: 'Free', fontSize: 32, fg: '#0c322c', x: 10, y: 80 },
    { id: 'photo-1', kind: 'image', name: 'Summit Photo', image: 'photo.jpg', fit: 'contain', imgpos: 'center', x: 20, y: 20 },
  ];
  // Selection order intentionally differs from boxes array order (#8)
  let sel = ['photo-1', 'free-text'];
  const selListeners = new Set<(ids: string[]) => void>();
  const modelListeners = new Set<() => void>();
  let commits = 0;

  // Inherited group lock detected cleanly (#1)
  const lockedSet = effectiveLockedIds(boxes);
  assert.equal(lockedSet.has('child-text'), true, 'child inherits lock from parent group');
  assert.equal(lockedSet.has('free-text'), false);

  const fakeDesign: DesignCanvasPorts = {
    selection: {
      get: () => sel,
      set: (ids: string[]) => {
        sel = [...ids];
        for (const cb of selListeners) cb(sel);
      },
      onChange: (cb: (ids: string[]) => void) => {
        selListeners.add(cb);
        return () => { selListeners.delete(cb); };
      },
    },
    artboard: { active: () => '', focus: () => {}, onChange: () => () => {} },
    thumb: () => document.createElement('div'),
    model: {
      blockId: 'boxes',
      cfg: {
        idField: 'id', kindField: 'kind', xField: 'x', yField: 'y', wField: 'w', hField: 'h',
        rotationField: 'rot', textColorField: 'fg', fontSizeField: 'fontSize', fontField: 'font',
        fitField: 'fit', imgPosField: 'imgpos',
      } as DesignCanvasPorts['model']['cfg'],
      frame: null,
      getBoxes: () => boxes,
      commit: (next: Box[]) => {
        commits += 1;
        boxes = next;
        for (const cb of modelListeners) cb();
      },
      setField: (ids: string[], field: string, value: unknown) => {
        commits += 1;
        boxes = boxes.map((b) => (ids.includes(String(b.id)) ? { ...b, [field]: value } as Box : b));
        for (const cb of modelListeners) cb();
      },
      subscribe: (cb: () => void) => {
        modelListeners.add(cb);
        return () => { modelListeners.delete(cb); };
      },
      getInput: () => undefined,
      setInput: () => {},
    },
    navigatorActions: { duplicateFrame: () => {}, deleteFrame: () => {}, addArtboardAfter: () => {} },
    inspectorActions: { pickImage: () => {}, openGradient: () => {}, arrange: () => {}, openTimeline: () => {}, openStudio: () => {} },
    fonts: { options: () => [], weights: () => [] },
    fields: [],
    activeFrameId: () => '',
    activeFrameRect: () => null,
    contentRect: () => null,
    selectionRect: () => null,
    openLollyMenu: () => {},
    toggleTimeline: () => {},
    isTimelineOpen: () => false,
    toggleFramesPanel: () => {},
    isFramesPanelOpen: () => false,
    setColumnWidths: () => {},
    setInspector: () => {},
  };

  let viewState = { zoom: 1.5, panX: 120, panY: -45, scrollLeft: 30, scrollTop: 60 };
  const handle = mountDesignContextualActions({
    stageEl,
    canvasEl,
    toolId: 'design',
    toolName: 'Lolly Design',
    design: fakeDesign,
    canUndo: () => commits > 0,
    canRedo: () => false,
    undo: () => {},
    redo: () => {},
    fitAll: () => {},
    fitSelection: () => {},
    exportSheet: () => {},
    openInspector: () => {},
    getCanvasPosition: () => ({ ...viewState }),
    restoreCanvasPosition: (pos) => {
      viewState = {
        zoom: pos.zoom ?? viewState.zoom,
        panX: pos.panX ?? viewState.panX,
        panY: pos.panY ?? viewState.panY,
        scrollLeft: pos.scrollLeft ?? viewState.scrollLeft,
        scrollTop: pos.scrollTop ?? viewState.scrollTop,
      };
    },
    // Async font coverage resolver (#6)
    resolveFont: async (style) => style.font !== 'MissingBrandSans',
  });

  // #8: Cancel restores exact selection insertion order AND pan/zoom/scroll view
  handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  // Mixed selection produces 0 fictitious variations (#2)
  assert.equal(handle.tryVariations.candidates().length, 0, 'mixed selection yields zero fictitious variations');
  viewState = { zoom: 2.5, panX: 500, panY: 500, scrollLeft: 99, scrollTop: 99 };
  fakeDesign.selection.set(['free-text']);
  handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-cancel]')?.click();
  assert.deepEqual(sel, ['photo-1', 'free-text'], 'exact prior selection insertion order restored on Cancel');
  assert.deepEqual(viewState, { zoom: 1.5, panX: 120, panY: -45, scrollLeft: 30, scrollTop: 60 }, 'zoom + pan + scroll restored on Cancel');

  // #1 + #6: Select child inside locked group with missing font -> both lock AND missing-font warnings appear
  fakeDesign.selection.set(['child-text']);
  await Promise.resolve();
  await Promise.resolve();
  const warningsText = handle.el.querySelector('[data-ctx-warnings]')?.textContent ?? '';
  assert.match(warningsText, /locked/i, 'inherited group lock surfaces warning');
  assert.match(warningsText, /MissingBrandSans.*missing/i, 'async resolveFont surfaces missing-font warning');

  // #1: Open Try on child-text (locked by parent group), switch selection to unlocked free-text while Try is open -> Apply MUST STILL REFUSE!
  handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  fakeDesign.selection.set(['free-text']);
  const applyBtn = handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')!;
  applyBtn.click();
  await Promise.resolve();
  assert.equal(commits, 0, 'switching selection after opening Try cannot bypass target lock');
  handle.tryVariations.close('cancelled');

  // #3 + #9: Photo variations use real fit/imgpos/imageFraming, preview matches renderer, and preview buttons keep focus and arrow navigation.
  fakeDesign.selection.set(['photo-1']);
  handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const cards = [...handle.tryVariations.el.querySelectorAll<HTMLButtonElement>('[data-try-card]')];
  assert.equal(cards.length, 3);
  // photo-1 is already 'contain', so no-op "Show whole photo" was filtered out:
  // cards are [0] Fill frame, [1] Closer crop (120% framing), [2] Top focus.
  cards[0]!.focus();
  cards[0]!.click();
  assert.equal(document.activeElement, cards[0], 'clicking a variation card preserves focus on that exact button node');
  // ArrowRight navigates to card 1 ("Closer crop") and keeps focus there
  const listEl = handle.tryVariations.el.querySelector<HTMLElement>('[data-try-list]')!;
  listEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, cards[1]);
  assert.equal(cards[1]!.getAttribute('aria-pressed'), 'true');
  assert.equal(cards[1]!.tabIndex, 0);
  assert.equal(cards[0]!.getAttribute('aria-pressed'), 'false');
  assert.equal(cards[0]!.tabIndex, 0);

  // Disposable preview CSS matches community/design/hooks.js imgCss (#3)
  assert.equal(imgEl.style.objectFit, 'cover');
  assert.equal(imgEl.style.objectPosition, '50% 50%');
  assert.equal(imgEl.style.transformOrigin, '50% 50%');
  assert.equal(imgEl.style.transform, 'scale(1.2)');

  // #5: Remote deletion of photo-1 during compare -> Apply blocked, Keep both clones from compared revision snapshot!
  boxes = boxes.filter((b) => b.id !== 'photo-1');
  for (const cb of modelListeners) cb();
  assert.equal(handle.tryVariations.hasRemoteChange(), true);
  assert.equal(handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')!.disabled, true);
  handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-keep-both]')!.click();
  await Promise.resolve();
  assert.equal(commits, 1, 'Keep both still creates named sibling from exact compared revision even after remote delete');
  const createdSibling = boxes.find((b) => String(b.name ?? '').includes('Summit Photo'));
  assert.ok(createdSibling, 'named sibling created from compared revision');
  assert.equal(createdSibling.fit, 'cover');
  assert.equal(createdSibling.imgpos, 'center');
  assert.deepEqual(createdSibling.imageFraming, { x: 50, y: 50, zoom: 120 });

  // #4: Repeat Keep both after deleting the first sibling -> ID is still fresh ULID, never colliding
  const firstSiblingId = String(createdSibling.id);
  boxes = boxes.filter((b) => b.id !== firstSiblingId);
  const secondSiblingId = mintUniqueBoxId(new Set(boxes.map((b) => String(b.id))));
  assert.notEqual(secondSiblingId, firstSiblingId);

  handle.destroy();

  // #10: Utility mount reads real declared runtime inputs and commits real updates
  const utilStage = document.createElement('div');
  document.body.appendChild(utilStage);
  let utilModel = [
    { id: 'style', label: 'Style', control: 'select', value: 'clean', options: [{ value: 'clean', label: 'Clean' }, { value: 'bold', label: 'Bold' }] },
    { id: 'rounded', label: 'Rounded', control: 'checkbox', value: false },
  ];
  let utilCommits = 0;
  const utilHandle = mountUtilityContextualActions({
    stageEl: utilStage,
    toolId: 'qr-code',
    toolName: 'QR Code',
    getRevision: () => JSON.stringify(utilModel),
    getInputs: () => readUtilityInputSnapshots(utilModel),
    canUndo: () => utilCommits > 0,
    undo: () => {},
    exportPiece: () => {},
    onCommitVariation: (cand) => {
      const patches = cand.patch.inputPatches;
      if (!patches) return false;
      utilCommits += 1;
      utilModel = utilModel.map((m) => (m.id in patches ? { ...m, value: patches[m.id] as never } : m));
      return true;
    },
  });
  utilHandle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  assert.equal(utilHandle.tryVariations.candidates().length, 2, 'utility generates variations from its real declared inputs');
  assert.equal(utilHandle.tryVariations.el.querySelector('[data-try-card]')?.textContent, 'Style: Bold');
  utilHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  utilHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')?.click();
  await Promise.resolve();
  assert.equal(utilCommits, 1);
  assert.equal(utilModel[0]!.value, 'bold', 'utility Apply committed the real declared input value');
  utilHandle.destroy();

  // #2: Returning false from onCommit keeps Try open and reports failure instead of announcing success
  const noopStage = document.createElement('div');
  document.body.appendChild(noopStage);
  const noopHandle = mountContextualActions({
    stageEl: noopStage,
    getContext: () => ({
      toolId: 'design',
      toolName: 'Poster',
      surface: 'design',
      revision: 'rev-1',
      selection: [{ id: 't1', kind: 'text', text: 'Title', fontSize: 40 }],
      commands: { exportPiece: () => {} },
    }),
    onCommitVariation: () => false,
  });
  noopHandle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  noopHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  noopHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')?.click();
  await Promise.resolve();
  assert.equal(noopHandle.tryVariations.isOpen(), true, 'no-op commit keeps Try open instead of reporting success');
  assert.match(noopHandle.tryVariations.el.querySelector('[data-try-alerts]')?.textContent ?? '', /No changes were applied/i);
  noopHandle.destroy();
});

test('round-2 regressions: utility preview Apply without false drift, Design no-op diff rejection, and full-text missing-font detection past 64 chars', async () => {
  // ── 1. Real utility runtime bridge (setInputNoHistory mutates live model) does NOT block Apply ──
  const stage = document.createElement('div');
  document.body.appendChild(stage);
  const listeners = new Set<() => void>();
  let liveModel = [
    { id: 'style', label: 'Style', control: 'select', value: 'clean', options: [{ value: 'clean', label: 'Clean' }, { value: 'bold', label: 'Bold' }] },
    { id: 'rounded', label: 'Rounded', control: 'checkbox', value: false },
  ];
  let committedWrites = 0;
  let dirtyMarks = 0;
  let previewWrites = 0;

  const fakeRuntime = {
    getModel: () => liveModel,
    setInput: (id: string, value: unknown) => {
      committedWrites += 1;
      liveModel = liveModel.map((m) => (m.id === id ? { ...m, value: value as never } : m));
      for (const cb of listeners) cb();
    },
    setInputNoHistory: (id: string, value: unknown) => {
      previewWrites += 1;
      liveModel = liveModel.map((m) => (m.id === id ? { ...m, value: value as never } : m));
      for (const cb of listeners) cb();
    },
    subscribe: (cb: () => void) => {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
  };

  const bridge = createUtilityRuntimeBridge(fakeRuntime, {
    markUserDirty: () => { dirtyMarks += 1; },
  });
  const utilHandle = mountUtilityContextualActions({
    stageEl: stage,
    toolId: 'qr-code',
    toolName: 'QR Code',
    getRevision: bridge.getRevision,
    getInputs: bridge.getInputs,
    subscribe: bridge.subscribe,
    canUndo: () => committedWrites > 0,
    undo: () => {},
    exportPiece: () => {},
    preview: bridge.preview,
    onCommitVariation: bridge.onCommitVariation,
  });

  // Open Try, pick a variation -> live preview updates via setInputNoHistory with zero committed writes or false drift
  utilHandle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  utilHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  assert.ok(previewWrites > 0, 'preview wrote through setInputNoHistory');
  assert.equal(liveModel[0]!.value, 'bold', 'live model shows transient preview');
  assert.equal(committedWrites, 0, 'zero committed writes during preview');
  assert.equal(dirtyMarks, 0, 'zero dirty marks during preview');
  assert.equal(utilHandle.tryVariations.hasRemoteChange(), false, 'own preview never triggers remote drift');

  // Click Apply -> commits cleanly ONCE instead of blocking on false remote drift!
  utilHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')?.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(utilHandle.tryVariations.isOpen(), false, 'Apply succeeds and closes Try cleanly');
  assert.equal(committedWrites, 1, 'Apply committed once via runtime.setInput');
  assert.equal(dirtyMarks, 1, 'Apply marked user dirty once');
  assert.equal(liveModel[0]!.value, 'bold', 'final live model carries applied value');

  // Reopen Try, preview a variation, then simulate a genuine external change -> MUST trigger drift and block Apply!
  utilHandle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  utilHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  fakeRuntime.setInput('rounded', true);
  assert.equal(utilHandle.tryVariations.hasRemoteChange(), true, 'real external edit still triggers drift protection');
  assert.equal(utilHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')!.disabled, true);
  // Cancel restores only our previewed key without clobbering the external edit
  utilHandle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-cancel]')?.click();
  assert.equal(liveModel[1]!.value, true, 'external edit preserved after Cancel');
  utilHandle.destroy();

  // ── 2. Design no-op commit rejected + 3. Missing-font check scans glyphs past character 64 ──
  const stage2 = document.createElement('div');
  const canvas2 = document.createElement('div');
  stage2.appendChild(canvas2);
  document.body.appendChild(stage2);

  const longTextWithLateUnsupportedGlyph = `${'A'.repeat(80)} \u2603`;
  const boxes2: Box[] = [
    { id: 't-long', kind: 'text', name: 'Long Copy', text: longTextWithLateUnsupportedGlyph, fontSize: 36, font: 'AsciiOnlyFont', fg: '#0c322c', x: 0, y: 0 },
    { id: 'p-cover', kind: 'image', name: 'Already Cover', image: 'x.jpg', fit: 'cover', imgpos: 'center', x: 0, y: 0 },
  ];
  let sel2 = ['t-long'];
  const selListeners2 = new Set<(ids: string[]) => void>();
  let designCommits2 = 0;

  const design2: DesignCanvasPorts = {
    selection: {
      get: () => sel2,
      set: (ids: string[]) => { sel2 = [...ids]; for (const cb of selListeners2) cb(sel2); },
      onChange: (cb: (ids: string[]) => void) => { selListeners2.add(cb); return () => { selListeners2.delete(cb); }; },
    },
    artboard: { active: () => '', focus: () => {}, onChange: () => () => {} },
    thumb: () => document.createElement('div'),
    model: {
      blockId: 'boxes',
      cfg: {
        idField: 'id', kindField: 'kind', xField: 'x', yField: 'y', wField: 'w', hField: 'h',
        rotationField: 'rot', textColorField: 'fg', fontSizeField: 'fontSize', fontField: 'font',
        fitField: 'fit', imgPosField: 'imgpos',
      } as DesignCanvasPorts['model']['cfg'],
      frame: null,
      getBoxes: () => boxes2,
      commit: () => { designCommits2 += 1; },
      setField: () => { designCommits2 += 1; },
      subscribe: () => () => {},
      getInput: () => undefined,
      setInput: () => {},
    },
    navigatorActions: { duplicateFrame: () => {}, deleteFrame: () => {}, addArtboardAfter: () => {} },
    inspectorActions: { pickImage: () => {}, openGradient: () => {}, arrange: () => {}, openTimeline: () => {}, openStudio: () => {} },
    fonts: { options: () => [], weights: () => [] },
    fields: [],
    activeFrameId: () => '',
    activeFrameRect: () => null,
    contentRect: () => null,
    selectionRect: () => null,
    openLollyMenu: () => {},
    toggleTimeline: () => {},
    isTimelineOpen: () => false,
    toggleFramesPanel: () => {},
    isFramesPanelOpen: () => false,
    setColumnWidths: () => {},
    setInspector: () => {},
  };

  let seenSample = '';
  const handle2 = mountDesignContextualActions({
    stageEl: stage2,
    canvasEl: canvas2,
    toolId: 'design',
    toolName: 'Lolly Design',
    design: design2,
    canUndo: () => false,
    canRedo: () => false,
    undo: () => {},
    redo: () => {},
    fitAll: () => {},
    fitSelection: () => {},
    exportSheet: () => {},
    openInspector: () => {},
    // Reject whenever the late snowman glyph (\u2603) appears anywhere in the text!
    resolveFont: async (_style, sample) => {
      seenSample = sample;
      return !sample.includes('\u2603');
    },
  });

  await Promise.resolve();
  await Promise.resolve();
  assert.ok(seenSample.includes('\u2603'), 'font check receives glyphs beyond character 64');
  assert.match(
    handle2.el.querySelector('[data-ctx-warnings]')?.textContent ?? '',
    /AsciiOnlyFont.*missing/i,
    'missing-font warning surfaces for an unsupported glyph past char 64',
  );

  // Select photo already at centred cover: no-op "Fill frame" is omitted and every offered candidate causes a real change
  design2.selection.set(['p-cover']);
  handle2.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const offered = handle2.tryVariations.candidates();
  assert.equal(offered.length, 3);
  assert.equal(offered.some((c) => c.id.startsWith('photo-fill-frame')), false, 'identical Fill frame no-op not offered');
  assert.equal(designCommits2, 0);
  handle2.destroy();

  // Direct Design applyBoxPatch diff check returns changed: false on identical values and true on real changes
  const fieldNames = { fontSizeField: 'fontSize', colorField: 'fg', weightField: 'weight', fitField: 'fit', imgPosField: 'imgpos' };
  const noopResult = applyBoxPatch(boxes2[1]!, { fit: 'cover', imgpos: 'center', imageFraming: null }, fieldNames);
  assert.equal(noopResult.changed, false, 'applyBoxPatch rejects identical no-op patch');
  const realResult = applyBoxPatch(boxes2[1]!, { fit: 'cover', imgpos: 'top', imageFraming: null }, fieldNames);
  assert.equal(realResult.changed, true, 'applyBoxPatch detects real imgpos change');
  assert.equal(realResult.box.imgpos, 'top');
});

test('guided sharing follows the current Design selection without changing history', async () => {
  const h = createHarness();
  for (const ids of [['headline'], ['hero-photo'], ['headline', 'hero-photo']]) {
    h.setSelection(ids);
    const action = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="guided-share"]');
    assert.equal(action?.textContent?.trim(), 'Let someone change this');
    action!.click();
    await Promise.resolve();
    assert.equal(h.calls.at(-1), 'guided:' + ids.join(','));
  }
  assert.equal(h.undoDepth, 0);
  h.handle.destroy();
});

test('quick bar collapse, dismiss/restore, drag-move clamping/keyboard, panel coordination, and warning dismissal rules', () => {
  const h = createHarness({
    items: [
      { id: 'headline', kind: 'text', name: 'Summit Headline', text: 'Open Source Summit', fontSize: 48, fontFamily: 'CustomMissingFace', fontMissing: true },
      { id: 'subtitle', kind: 'text', name: 'Subtitle', text: 'Berlin 2026', fontSize: 28 },
    ],
    initialSelection: ['headline'],
  });

  // m2: floating bar, restore chip, Try, and How do I all share .surface--frosted
  assert.equal(h.handle.el.classList.contains('surface--frosted'), true);
  assert.equal(h.handle.restoreEl.classList.contains('surface--frosted'), true);
  assert.equal(h.handle.tryVariations.el.classList.contains('surface--frosted'), true);
  assert.equal(h.handle.howDoI.el.classList.contains('surface--frosted'), true);

  // M4: Required warnings (missing font) cannot be dismissed and stay visible even when collapsed
  assert.equal(h.handle.el.querySelector('[data-ctx-warning-dismiss]'), null, 'required warning has no dismiss button');
  assert.equal(h.handle.el.querySelector<HTMLElement>('[data-ctx-warnings]')?.hidden, false);

  // 2. Collapse / expand toggles compact pill state, closes open panels, keeps required warnings, and persists in sessionStorage
  const collapseBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-collapse]')!;
  const primaryRow = h.handle.el.querySelector<HTMLElement>('[data-ctx-primary-row]')!;
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  assert.equal(h.handle.tryVariations.isOpen(), true);
  collapseBtn.click();
  assert.equal(h.handle.isCollapsed(), true);
  assert.equal(h.handle.el.getAttribute('data-ctx-collapsed'), '1');
  assert.equal(collapseBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(primaryRow.hidden, true);
  assert.equal(h.handle.tryVariations.isOpen(), false, 'M3: collapsing bar closes open Try panel');
  assert.equal(h.handle.el.querySelector<HTMLElement>('[data-ctx-warnings]')?.hidden, false, 'M4: required warning stays visible while collapsed');
  assert.equal(sessionStorage.getItem(CTX_BAR_COLLAPSED_KEY), '1');

  // M3: Opening How do I via Alt+/ and highlighting a control auto-expands the collapsed bar
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', altKey: true, bubbles: true, cancelable: true }));
  assert.equal(h.handle.howDoI.isOpen(), true);
  const hdiInput = h.handle.howDoI.el.querySelector<HTMLInputElement>('[data-hdi-input]')!;
  hdiInput.value = 'change colour';
  hdiInput.dispatchEvent(new Event('input', { bubbles: true }));
  h.handle.howDoI.el.querySelector<HTMLButtonElement>('[data-hdi-highlight="text-colour"]')?.click();
  assert.equal(h.handle.isCollapsed(), false, 'M3: highlighting a bar control expands collapsed bar');
  assert.equal(h.handle.el.querySelector('[data-ctx-action="text-colour"]')?.getAttribute('data-ctx-highlight'), '1');
  assert.equal(sessionStorage.getItem(CTX_BAR_COLLAPSED_KEY), '1', 'auto-reveal does not clobber user collapse pref');

  // Re-collapse and expand explicitly to clear session pref
  collapseBtn.click();
  collapseBtn.click();
  assert.equal(h.handle.isCollapsed(), false);
  assert.equal(h.handle.el.hasAttribute('data-ctx-collapsed'), false);
  assert.equal(primaryRow.hidden, false);
  assert.equal(sessionStorage.getItem(CTX_BAR_COLLAPSED_KEY), null);

  // 3. Dismiss / restore hides the bar, closes open How do I, focuses corner restore chip, and persists per session
  const dismissBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-dismiss]')!;
  const restoreBtn = h.stageEl.querySelector<HTMLButtonElement>('[data-ctx-restore]')!;
  assert.equal(h.handle.isDismissed(), false);
  assert.equal(restoreBtn.hidden, true);
  dismissBtn.click();
  assert.equal(h.handle.isDismissed(), true);
  assert.equal(h.handle.el.hidden, true);
  assert.equal(h.handle.howDoI.isOpen(), false, 'M3: dismissing bar closes open How do I');
  assert.equal(restoreBtn.hidden, false);
  assert.equal(document.activeElement, restoreBtn, 'M3: dismissing bar focuses visible restore chip');
  assert.equal(sessionStorage.getItem(CTX_BAR_DISMISSED_KEY), '1');

  restoreBtn.click();
  assert.equal(h.handle.isDismissed(), false);
  assert.equal(h.handle.el.hidden, false);
  assert.equal(restoreBtn.hidden, true);
  assert.equal(sessionStorage.getItem(CTX_BAR_DISMISSED_KEY), null);

  // M2: inline docking mirrors data-ctx-dock="inline" onto restoreEl
  h.handle.el.dataset.ctxDock = 'inline';
  h.handle.sync();
  assert.equal(h.handle.restoreEl.dataset.ctxDock, 'inline', 'M2: inline dock mirrors onto restoreEl');
  delete h.handle.el.dataset.ctxDock;
  h.handle.sync();
  assert.equal(h.handle.restoreEl.hasAttribute('data-ctx-dock'), false);

  // 4. Drag-move clamps inside stage + safe-area/reserve bounds, supports keyboard arrows + Home, and updates panel anchor (M1, M3, m1)
  h.stageEl.style.setProperty('--stage-reserve-top', '52px');
  h.stageEl.style.setProperty('--safe-top', '10px');
  h.stageEl.style.setProperty('--safe-bottom', '12px');
  h.stageEl.style.setProperty('--vv-bottom', '20px');
  const stageRect = { left: 0, top: 0, right: 1000, bottom: 700, width: 1000, height: 700, x: 0, y: 0, toJSON() {} };
  let barHeight = 40;
  h.stageEl.getBoundingClientRect = () => stageRect as DOMRect;
  h.handle.el.getBoundingClientRect = () => {
    const dx = Number.parseFloat(h.handle.el.style.getPropertyValue('--ctx-drag-x') || '0') || 0;
    const dy = Number.parseFloat(h.handle.el.style.getPropertyValue('--ctx-drag-y') || '0') || 0;
    return {
      left: 300 + dx, top: 620 + dy, right: 700 + dx, bottom: 620 + dy + barHeight,
      width: 400, height: barHeight, x: 300 + dx, y: 620 + dy, toJSON() {},
    } as DOMRect;
  };

  const dragBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-drag]')!;
  dragBtn.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: 320, clientY: 640 }));
  assert.equal(h.handle.el.classList.contains('is-dragging'), true);
  // m1: secondary pointer during active drag is ignored
  dragBtn.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 2, isPrimary: false, clientX: 500, clientY: 500 }));
  // Drag far off the top-left edge: minLeft = 8 => -292; minTop = 52 + 10 + 8 = 70 => 70 - 620 = -550
  window.dispatchEvent(new FakePointerEvent('pointermove', { bubbles: true, cancelable: true, pointerId: 1, clientX: -500, clientY: -500 }));
  window.dispatchEvent(new FakePointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, clientX: -500, clientY: -500 }));
  assert.equal(h.handle.el.classList.contains('is-dragging'), false);
  assert.equal(h.handle.el.getAttribute('data-ctx-moved'), '1');
  assert.equal(h.handle.el.style.getPropertyValue('--ctx-drag-x'), '-292px');
  assert.equal(h.handle.el.style.getPropertyValue('--ctx-drag-y'), '-550px');
  // M3: bar dragged into upper half anchors Try/How-do-I at bottom
  assert.equal(h.handle.tryVariations.el.getAttribute('data-ctx-anchor'), 'bottom');
  assert.equal(h.handle.howDoI.el.getAttribute('data-ctx-anchor'), 'bottom');

  // M1: expanding bar height re-clamps on sync so bottom never passes safe/vv reserves
  dragBtn.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 3, clientX: 100, clientY: 100 }));
  window.dispatchEvent(new FakePointerEvent('pointermove', { bubbles: true, cancelable: true, pointerId: 3, clientX: 100, clientY: 1200 }));
  dragBtn.dispatchEvent(new FakePointerEvent('lostpointercapture', { bubbles: true, pointerId: 3 }));
  assert.equal(h.handle.el.classList.contains('is-dragging'), false, 'm1: lostpointercapture ends drag');
  // maxTop = 700 - 12 - 20 - 8 - 40 = 620 => offsetY = 0; now grow barHeight to 120 and sync
  barHeight = 120;
  // Move slightly right first so bar is marked moved
  dragBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  h.handle.sync();
  // maxTop = 700 - 12 - 20 - 8 - 120 = 540 => offsetY = 540 - 620 = -80
  assert.equal(h.handle.el.style.getPropertyValue('--ctx-drag-y'), '-80px', 'M1: sync re-clamps moved bar when height grows');
  assert.equal(h.handle.tryVariations.el.getAttribute('data-ctx-anchor'), 'top', 'M3: lower-half moved bar anchors panels at top');

  // m1: Home key resets position
  dragBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
  assert.equal(h.handle.el.hasAttribute('data-ctx-moved'), false);
  assert.equal(h.handle.tryVariations.el.hasAttribute('data-ctx-anchor'), false);

  h.handle.destroy();
  assert.equal(h.stageEl.querySelector('[data-ctx-restore]'), null, 'destroy removes restore chip');

  // M4: Advisory (non-required) warning dismissal is selection-scoped, prunes when cleared, and transfers focus cleanly
  const stageWarn = document.createElement('div');
  document.body.appendChild(stageWarn);
  let activeSelection = [{ id: 'a', kind: 'text' as const, text: 'A' }];
  let showAdvisory = true;
  const warnHandle = mountContextualActions({
    stageEl: stageWarn,
    getContext: () => ({
      toolId: 'design',
      toolName: 'Poster',
      surface: 'design',
      revision: 'rev-1',
      selection: activeSelection,
      warnings: showAdvisory
        ? [{ id: 'adv-1', tone: 'warning', text: 'Advisory notice', required: false }]
        : [],
      commands: { exportPiece: () => {} },
    }),
  });
  const advDismiss = warnHandle.el.querySelector<HTMLButtonElement>('[data-ctx-warning-dismiss="adv-1"]')!;
  assert.ok(advDismiss, 'advisory warning includes dismiss button');
  advDismiss.focus();
  advDismiss.click();
  assert.equal(warnHandle.el.querySelector<HTMLElement>('[data-ctx-warnings]')?.hidden, true);
  assert.equal(document.activeElement, warnHandle.el.querySelector('[data-ctx-collapse]'), 'M4: focus moves to collapse button after last warning dismissed');

  // Switching to another selection shows the advisory warning freshly
  activeSelection = [{ id: 'b', kind: 'text' as const, text: 'B' }];
  warnHandle.sync();
  assert.equal(warnHandle.el.querySelector<HTMLElement>('[data-ctx-warnings]')?.hidden, false, 'M4: warning dismissal is scoped per selection');

  // Returning to selection A, clearing warning, then re-emitting it shows it freshly (pruned)
  activeSelection = [{ id: 'a', kind: 'text' as const, text: 'A' }];
  showAdvisory = false;
  warnHandle.sync();
  showAdvisory = true;
  warnHandle.sync();
  assert.equal(warnHandle.el.querySelector<HTMLElement>('[data-ctx-warnings]')?.hidden, false, 'M4: cleared warning is pruned and reappears freshly');
  warnHandle.destroy();
});

test('round-2 review regressions: canvas-resize re-clamp, Alt+/ mutual exclusion + focus fallback, and full font-family stack resolution', async () => {
  // 1. M1: canvas-resize event re-clamps a moved bar when stage reserves change
  const h = createHarness({ initialSelection: ['headline'] });
  const stageRect = { left: 0, top: 0, right: 1000, bottom: 700, width: 1000, height: 700, x: 0, y: 0, toJSON() {} };
  h.stageEl.getBoundingClientRect = () => stageRect as DOMRect;
  h.handle.el.getBoundingClientRect = () => {
    const dx = Number.parseFloat(h.handle.el.style.getPropertyValue('--ctx-drag-x') || '0') || 0;
    const dy = Number.parseFloat(h.handle.el.style.getPropertyValue('--ctx-drag-y') || '0') || 0;
    return {
      left: 300 + dx, top: 620 + dy, right: 700 + dx, bottom: 660 + dy,
      width: 400, height: 40, x: 300 + dx, y: 620 + dy, toJSON() {},
    } as DOMRect;
  };
  const dragBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-drag]')!;
  dragBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  assert.equal(h.handle.el.getAttribute('data-ctx-moved'), '1');
  // Now open a 200px bottom timeline reserve and dispatch a non-bubbling canvas-resize on a child canvasEl
  const childCanvas = document.createElement('div');
  h.stageEl.appendChild(childCanvas);
  h.stageEl.style.setProperty('--stage-reserve-bottom', '200px');
  childCanvas.dispatchEvent(new Event('canvas-resize'));
  // maxTop = 700 - 200 - 8 - 40 = 452 => offsetY = 452 - 620 = -168
  assert.equal(h.handle.el.style.getPropertyValue('--ctx-drag-y'), '-168px', 'M1: canvas-resize re-clamps moved bar above new reserve');

  // 2a. M3: Open Try -> focus collapse -> press Alt+/ -> Try closes and How do I opens (never simultaneous)
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  assert.equal(h.handle.tryVariations.isOpen(), true);
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-collapse]')?.focus();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', altKey: true, bubbles: true, cancelable: true }));
  assert.equal(h.handle.howDoI.isOpen(), true, 'Alt+/ opens How do I');
  assert.equal(h.handle.tryVariations.isOpen(), false, 'M3: Alt+/ closes open Try panel');

  // 2b. M3: Open How do I from a button that gets replaced on sync -> closing falls back to live visible control
  h.handle.howDoI.close(false);
  const colourBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="text-colour"]')!;
  colourBtn.focus();
  h.handle.howDoI.open(colourBtn);
  h.handle.sync(); // rebuilds primaryRowEl, disconnecting old colourBtn
  assert.equal(colourBtn.isConnected, false);
  h.handle.howDoI.close(true);
  assert.equal(
    document.activeElement,
    h.handle.el.querySelector('[data-ctx-action="how-do-i"]'),
    'M3: disconnected opener falls back to live visible How do I button',
  );
  h.handle.destroy();

  // 3. M5: Full font-family stack passed to resolveFont and cached per full stack
  const stage3 = document.createElement('div');
  const canvas3 = document.createElement('div');
  stage3.appendChild(canvas3);
  document.body.appendChild(stage3);
  const boxes3: Box[] = [
    { id: 't1', kind: 'text', name: 'Stack A', text: 'Hello', fontSize: 32, font: '"Missing Font", "Available Fallback"', fg: '#000', x: 0, y: 0 },
    { id: 't2', kind: 'text', name: 'Stack B', text: 'Hello', fontSize: 32, font: '"Missing Font", "Other Fallback"', fg: '#000', x: 0, y: 50 },
  ];
  let sel3 = ['t1'];
  const selListeners3 = new Set<(ids: string[]) => void>();
  const design3: DesignCanvasPorts = {
    selection: {
      get: () => sel3,
      set: (ids: string[]) => { sel3 = [...ids]; for (const cb of selListeners3) cb(sel3); },
      onChange: (cb: (ids: string[]) => void) => { selListeners3.add(cb); return () => { selListeners3.delete(cb); }; },
    },
    artboard: { active: () => '', focus: () => {}, onChange: () => () => {} },
    thumb: () => document.createElement('div'),
    model: {
      blockId: 'boxes',
      cfg: { idField: 'id', kindField: 'kind', xField: 'x', yField: 'y', wField: 'w', hField: 'h', rotationField: 'rot', fontField: 'font', fontSizeField: 'fontSize', textColorField: 'fg' } as DesignCanvasPorts['model']['cfg'],
      frame: null,
      getBoxes: () => boxes3,
      commit: () => {},
      setField: () => {},
      subscribe: () => () => {},
      getInput: () => undefined,
      setInput: () => {},
    },
    navigatorActions: { duplicateFrame: () => {}, deleteFrame: () => {}, addArtboardAfter: () => {} },
    inspectorActions: { pickImage: () => {}, openGradient: () => {}, arrange: () => {}, openTimeline: () => {}, openStudio: () => {} },
    fonts: { options: () => [], weights: () => [] },
    fields: [],
    activeFrameId: () => '',
    activeFrameRect: () => null,
    contentRect: () => null,
    selectionRect: () => null,
    openLollyMenu: () => {},
    toggleTimeline: () => {},
    isTimelineOpen: () => false,
    toggleFramesPanel: () => {},
    isFramesPanelOpen: () => false,
    setColumnWidths: () => {},
    setInspector: () => {},
  };
  const seenFonts: string[] = [];
  const handle3 = mountDesignContextualActions({
    stageEl: stage3,
    canvasEl: canvas3,
    toolId: 'design',
    toolName: 'Lolly Design',
    design: design3,
    canUndo: () => false,
    canRedo: () => false,
    undo: () => {},
    redo: () => {},
    fitAll: () => {},
    fitSelection: () => {},
    exportSheet: () => {},
    openInspector: () => {},
    resolveFont: async (style) => {
      seenFonts.push(style.font ?? '');
      return Boolean(style.font?.includes('Available Fallback'));
    },
  });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(seenFonts, ['"Missing Font", "Available Fallback"'], 'M5: passes full font-family stack to resolveFont');
  assert.equal(handle3.el.querySelector<HTMLElement>('[data-ctx-warnings]')?.hidden, true, 'M5: stack covered by Available Fallback emits no warning');

  design3.selection.set(['t2']);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(
    seenFonts,
    ['"Missing Font", "Available Fallback"', '"Missing Font", "Other Fallback"'],
    'M5: stacks sharing a primary face cache separately',
  );
  assert.equal(handle3.el.querySelector<HTMLElement>('[data-ctx-warnings]')?.hidden, false, 'M5: uncovered second stack emits missing-font warning');
  handle3.destroy();
});
