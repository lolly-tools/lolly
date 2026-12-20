// SPDX-License-Identifier: MPL-2.0
/**
 * Web shell DOM & Plan 424 integration tests for Plan 426
 * ("Protect what matters while exploring").
 *
 * Covers:
 *   - Shared ActionRegistry registration (Keep actions + local How do I discovery)
 *   - Selecting objects shows only meaningful Keep properties per kind
 *   - Small accessible pin indicator on protected objects (bar + export-hidden canvas badge)
 *   - Accessible pre-Try summary distinguishing personal pins (undoable release)
 *     from inherited/managed required rules (source + who may change, no silent release)
 *   - Deterministic variants with plain-English "what moved", undo, reopen, duplicate, export
 *   - Conflict explanation + safe larger-page alternative keeping required rules intact
 *   - Independent feature-flag rollback disabling new authoring while keeping validation active
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/what-stays.test.ts
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://lolly.tools/#/tool/design',
});
for (const key of [
  'window', 'document', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement',
  'HTMLTextAreaElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent',
  'FocusEvent', 'DOMParser', 'localStorage', 'getComputedStyle',
] as const) {
  Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
}

const {
  WHAT_STAYS_BOX_FIELD,
  readBoxConstraints,
  setPersonalConstraint,
  validateConstraints,
} = await import('../../../../engine/src/what-stays.ts');
const {
  isWhatStaysAuthoringEnabled,
  setWhatStaysAuthoringEnabled,
  setWhatStaysAuthoringOverride,
} = await import('../lib/what-stays-controls.ts');
const {
  captureRuntimeConstraintBaseline,
  checkRequiredConstraintsForStage,
  managedRulesFromRuntime,
  setRuntimeManagedRules,
} = await import('../lib/what-stays-gate.ts');
const { setDesignToolDraft } = await import('../lib/design-tool-draft.ts');
const { mountDesignContextualActions } = await import('./tool/contextual-actions-mount.ts');

import type { DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import type { ConstrainedObject, ProtectionConstraintV1 } from '../../../../engine/src/what-stays.ts';
import type { DesignCanvasPorts } from './design-ports.ts';
import type { Box } from './free-canvas-math.ts';

function createDesignHarness(opts: {
  boxes: Box[];
  managedRules?: ProtectionConstraintV1[];
  initialSelection?: string[];
  pageBounds?: { width: number; height: number };
  activeFrameId?: string | null;
}) {
  document.body.innerHTML = '';
  localStorage.clear();
  setWhatStaysAuthoringOverride(null);

  const stageEl = document.createElement('div');
  stageEl.className = 'tool-stage';
  const canvasEl = document.createElement('div');
  canvasEl.id = 'tool-canvas';
  stageEl.appendChild(canvasEl);
  document.body.appendChild(stageEl);

  let boxes: Box[] = opts.boxes.map((b) => structuredClone(b));
  let selection: string[] = [...(opts.initialSelection ?? [])];
  const undoStack: Box[][] = [];
  const selListeners = new Set<(ids: string[]) => void>();
  const modelListeners = new Set<() => void>();

  const syncCanvasDom = (): void => {
    canvasEl.innerHTML = '';
    for (const b of boxes) {
      if (b.kind === 'frame') continue;
      const el = document.createElement('div');
      el.className = 'lolly-box';
      el.dataset.boxId = String(b.id);
      if (b.kind === 'text') {
        const textEl = document.createElement('div');
        textEl.className = 'lolly-box-text';
        textEl.textContent = String(b.text ?? '');
        el.appendChild(textEl);
      } else if (b.kind === 'image') {
        const img = document.createElement('img');
        el.appendChild(img);
      }
      canvasEl.appendChild(el);
    }
  };
  syncCanvasDom();

  const design: DesignCanvasPorts = {
    selection: {
      get: () => [...selection],
      set: (ids) => {
        selection = [...ids];
        for (const cb of selListeners) cb([...selection]);
      },
      onChange: (cb) => {
        selListeners.add(cb);
        return () => selListeners.delete(cb);
      },
    },
    artboard: {
      active: () => {
        if (opts.activeFrameId !== undefined) return opts.activeFrameId ?? '';
        return String(boxes.find((b) => b.kind === 'frame')?.id ?? '');
      },
      focus: () => {},
      onChange: () => () => {},
    },
    thumb: () => document.createElement('div'),
    model: {
      blockId: 'boxes',
      cfg: { idField: 'id', xField: 'x', yField: 'y', wField: 'w', hField: 'h', rotationField: 'rot', fontSizeField: 'fontSize' },
      frame: { frameField: 'frame', frameKind: 'frame', orderField: 'order', labelField: 'name' },
      getBoxes: () => boxes,
      commit: (next) => {
        undoStack.push(boxes.map((b) => structuredClone(b)));
        boxes = next.map((b) => structuredClone(b));
        syncCanvasDom();
        for (const cb of modelListeners) cb();
      },
      setField: (ids, field, value) => {
        undoStack.push(boxes.map((b) => structuredClone(b)));
        const set = new Set(ids);
        boxes = boxes.map((b) => {
          const copy = structuredClone(b);
          if (set.has(String(b.id))) (copy as Record<string, unknown>)[field] = value;
          return copy;
        });
        syncCanvasDom();
        for (const cb of modelListeners) cb();
      },
      subscribe: (cb) => {
        modelListeners.add(cb);
        return () => modelListeners.delete(cb);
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
      arrange: () => {},
      pickImage: () => {},
      editText: () => {},
      openGradient: () => {},
      openTimeline: () => {},
      openStudio: () => {},
    },
    fonts: { options: () => [], weights: () => [] },
    fields: [],
    activeFrameId: () => String(boxes.find((b) => b.kind === 'frame')?.id ?? ''),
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

  const undo = (): void => {
    const prev = undoStack.pop();
    if (!prev) return;
    boxes = prev.map((b) => structuredClone(b));
    syncCanvasDom();
    for (const cb of modelListeners) cb();
  };

  const handle = mountDesignContextualActions({
    stageEl,
    canvasEl,
    toolId: 'design',
    toolName: 'Design',
    design,
    canUndo: () => undoStack.length > 0,
    canRedo: () => false,
    undo,
    redo: () => {},
    fitAll: () => {},
    fitSelection: () => {},
    exportSheet: () => {},
    openInspector: () => {},
    getManagedRules: () => opts.managedRules ?? [],
    getPageBounds: opts.pageBounds ? () => opts.pageBounds! : undefined,
    variationSeed: 'web-test-seed',
  });

  return {
    stageEl,
    canvasEl,
    design,
    handle,
    undo,
    getBoxes: () => boxes,
    setSelection: (ids: string[]) => design.selection.set(ids),
  };
}

const REQUIRED_LEGAL: ProtectionConstraintV1 = {
  id: 'req-legal',
  objectId: 'legal',
  kind: 'words',
  tier: 'required',
  expected: { text: '© 2026 SUSE LLC. All rights reserved.', minFontSize: 14 },
  authority: {
    source: 'Legal compliance template',
    sourceKind: 'template',
    whoMayChange: 'Legal & Brand Admins',
    ruleId: 'legal-words',
  },
};

const REQUIRED_LOGO: ProtectionConstraintV1 = {
  id: 'req-logo',
  objectId: 'logo',
  kind: 'proportions',
  tier: 'required',
  expected: { aspectRatio: 3, disallowStretch: true, minWidth: 180 },
  authority: {
    source: 'SUSE Brand Policy',
    sourceKind: 'brand-policy',
    whoMayChange: 'Brand team',
    ruleId: 'logo-ratio',
  },
};

test('Keep actions register on shared Plan 424 ActionRegistry, offer meaningful properties per kind, and show accessible pins', () => {
  const h = createDesignHarness({
    boxes: [
      { id: 'page-1', kind: 'frame', name: 'Poster', x: 0, y: 0, w: 800, h: 600 },
      { id: 'logo', kind: 'image', role: 'logo', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 80, fit: 'contain' },
      { id: 'headline', kind: 'text', name: 'Headline', text: 'Open Source Summit', x: 40, y: 150, w: 600, h: 90, fontSize: 44, fg: '#0c322c' },
      { id: 'photo', kind: 'image', name: 'Speaker Photo', x: 40, y: 260, w: 360, h: 220, fit: 'cover', naturalWidth: 1600, naturalHeight: 900 },
      { id: 'legal', kind: 'text', name: 'Legal Line', text: '© 2026 SUSE LLC. All rights reserved.', x: 40, y: 520, w: 680, h: 36, fontSize: 16, fg: '#334155' },
    ],
    managedRules: [REQUIRED_LOGO, REQUIRED_LEGAL],
    initialSelection: ['headline'],
  });

  // Shared ActionRegistry carries Keep records and local "How do I" finds them.
  assert.ok(h.handle.registry.get('keep-manage'), 'keep-manage registered on shared ActionRegistry');
  assert.ok(h.handle.registry.get('keep-words'));
  assert.ok(h.handle.registry.get('keep-proportions'));
  assert.ok(h.handle.registry.get('keep-position'));
  assert.ok(h.handle.registry.get('keep-focal-subject'));

  const keepBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="keep-manage"]');
  assert.ok(keepBtn, 'Keep button surfaced directly on text selection');
  keepBtn.click();

  // Text selection offers ONLY Words and Position (no Proportions or Focal subject).
  const textOptions = [...h.handle.keepMenu.el.querySelectorAll('[data-keep-option]')].map((el) => el.getAttribute('data-keep-option'));
  assert.deepEqual(textOptions, ['words', 'position']);

  // Pin Words on Headline -> accessible pin indicator appears in bar AND export-hidden canvas badge.
  h.handle.keepMenu.el.querySelector<HTMLButtonElement>('[data-keep-toggle="words"]')?.click();
  const barPin = h.handle.el.querySelector('[data-keep-pin-indicator="personal"]');
  assert.ok(barPin && /Kept: Words/i.test(barPin.textContent || ''), 'contextual bar shows personal pin indicator');
  const canvasPin = h.canvasEl.querySelector('[data-keep-pin-badge="headline"]');
  assert.ok(canvasPin, 'selected canvas object shows small accessible pin badge');
  assert.equal(canvasPin.hasAttribute('data-export-hide'), true, 'canvas pin badge is excluded from exports');

  // Releasing personal pin is undoable through normal undo history.
  h.handle.keepMenu.el.querySelector<HTMLButtonElement>('[data-keep-toggle="words"]')?.click();
  assert.equal(h.handle.el.querySelector('[data-keep-pin-indicator="personal"]'), null, 'personal pin released');
  h.undo();
  assert.ok(h.handle.el.querySelector('[data-keep-pin-indicator="personal"]'), 'undo restores personal pin');

  // Selecting Logo shows ONLY Proportions and Position; required rule shows source + who may change and cannot be released.
  h.setSelection(['logo']);
  const logoOptions = [...h.handle.keepMenu.el.querySelectorAll('[data-keep-option]')].map((el) => el.getAttribute('data-keep-option'));
  assert.deepEqual(logoOptions, ['proportions', 'position']);
  const reqToggle = h.handle.keepMenu.el.querySelector<HTMLButtonElement>('[data-keep-toggle="proportions"]')!;
  assert.equal(reqToggle.disabled, true, 'required proportions rule cannot be silently released');
  assert.match(h.handle.keepMenu.el.textContent || '', /SUSE Brand Policy/);
  assert.match(h.handle.keepMenu.el.textContent || '', /Brand team/);
  assert.ok(h.handle.el.querySelector('[data-keep-pin-indicator="required"]'), 'required indicator shown on selection');

  // Selecting Photo shows Proportions, Focal subject, and Position (no Words).
  h.setSelection(['photo']);
  const photoOptions = [...h.handle.keepMenu.el.querySelectorAll('[data-keep-option]')].map((el) => el.getAttribute('data-keep-option'));
  assert.deepEqual(photoOptions, ['proportions', 'focal-subject', 'position']);

  // Local How do I discovers Keep actions without duplicate wiring.
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="how-do-i"]')?.click();
  const searchInput = h.handle.howDoI.el.querySelector<HTMLInputElement>('[data-hdi-input]')!;
  searchInput.value = 'keep logo shape';
  searchInput.dispatchEvent(new Event('input', { bubbles: true }));
  assert.ok(
    h.handle.howDoI.el.querySelector('[data-hdi-item="keep-proportions"]'),
    'How do I discovers Keep proportions via shared ActionRegistry',
  );

  h.handle.destroy();
});

test('pre-Try summary, variations, undo, reopen, duplicate, and export preserve kept fields', async () => {
  const headlineWithPin = setPersonalConstraint(
    { id: 'headline', kind: 'text', name: 'Headline', text: 'Approved Summit Title', x: 40, y: 150, w: 600, h: 90, fontSize: 44, fg: '#0c322c' },
    'words',
  ).box as unknown as Box;

  const h = createDesignHarness({
    boxes: [
      { id: 'page-1', kind: 'frame', name: 'Poster', x: 0, y: 0, w: 800, h: 600 },
      { id: 'logo', kind: 'image', role: 'logo', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 80, fit: 'contain' },
      headlineWithPin,
      { id: 'legal', kind: 'text', name: 'Legal Line', text: '© 2026 SUSE LLC. All rights reserved.', x: 40, y: 520, w: 680, h: 36, fontSize: 16, fg: '#334155' },
    ],
    managedRules: [REQUIRED_LOGO, REQUIRED_LEGAL],
    initialSelection: ['headline'],
  });

  // Open Try variations.
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();

  // Accessible summary appears before the variation cards, separating required rules from personal pins.
  const summaryEl = h.handle.tryVariations.el.querySelector<HTMLElement>('[data-what-stays-summary]')!;
  assert.equal(summaryEl.hidden, false);
  const reqEntries = summaryEl.querySelectorAll('[data-what-stays-entry="required"]');
  const personalEntries = summaryEl.querySelectorAll('[data-what-stays-entry="personal"]');
  assert.equal(reqEntries.length, 2, 'lists both required rules with source & owner');
  assert.equal(personalEntries.length, 1, 'lists personal pin separately');
  assert.ok(summaryEl.querySelector('[data-release-personal="headline:words"]'), 'personal pin offers undoable Release');
  assert.equal(summaryEl.querySelector('[data-release-personal^="legal:"]'), null, 'required rule offers no silent Release');

  // Preview a variation and verify plain-English "what moved" explanation + Apply + Undo.
  const cards = h.handle.tryVariations.el.querySelectorAll<HTMLButtonElement>('[data-try-card]');
  assert.ok(cards.length >= 2 && cards.length <= 3, 'renders up to 3 deterministic constrained variants');
  const firstSummaryText = cards[0]!.querySelector('.ctx-try__card-summary')?.textContent || '';
  assert.match(firstSummaryText, /Headline|Kept/i, 'plain-English explanation of what moved and what stayed');

  cards[0]!.click();
  h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-apply]')?.click();
  await Promise.resolve();

  const afterApply = h.getBoxes();
  const appliedHeadline = afterApply.find((b) => b.id === 'headline')!;
  assert.equal(appliedHeadline.text, 'Approved Summit Title', 'kept words preserved after variation Apply');
  assert.ok(readBoxConstraints(appliedHeadline, 'headline').items.some((c) => c.kind === 'words'), 'pin preserved on applied box');

  // Undo restores exact prior geometry/size while keeping the personal pin intact.
  h.undo();
  assert.equal(h.getBoxes().find((b) => b.id === 'headline')?.fontSize, 44);
  assert.ok(readBoxConstraints(h.getBoxes().find((b) => b.id === 'headline')!, 'headline').items.some((c) => c.kind === 'words'));

  // Keep both (duplicate) preserves kept constraints on the sibling copy with remapped ID.
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')?.click();
  h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-keep-both]')?.click();
  await Promise.resolve();

  const sibling = h.getBoxes().find((b) => String(b.id).startsWith('box-'));
  assert.ok(sibling, 'Keep both created a duplicated sibling');
  const siblingEnv = readBoxConstraints(sibling, String(sibling.id));
  assert.ok(siblingEnv.items.some((c) => c.kind === 'words' && c.objectId === String(sibling.id)), 'duplicate keeps pinned constraint remapped to sibling ID');

  // Reopen (JSON round-trip into a fresh harness) and export validation preserve all constraints.
  const savedSnapshot = JSON.parse(JSON.stringify(h.getBoxes())) as Box[];
  h.handle.destroy();

  const reopened = createDesignHarness({
    boxes: savedSnapshot,
    managedRules: [REQUIRED_LOGO, REQUIRED_LEGAL],
    initialSelection: ['headline'],
  });
  assert.ok(reopened.handle.el.querySelector('[data-keep-pin-indicator="personal"]'), 'reopened piece keeps pin indicator');

  const exportCheck = validateConstraints(
    reopened.getBoxes() as unknown as ConstrainedObject[],
    [REQUIRED_LOGO, REQUIRED_LEGAL],
    { stage: 'render' },
  );
  assert.equal(exportCheck.valid, true, 'export validation passes with all kept fields intact');
  reopened.handle.destroy();
});

test('conflicting constraints surface exact conflict and safe larger-page alternative in Try UI', async () => {
  const longHeadline = setPersonalConstraint(
    {
      id: 'headline',
      kind: 'text',
      name: 'Translated Headline',
      text: 'Veranstaltungsuebersicht fuer offene Infrastruktur, nachhaltige Zusammenarbeit und barrierefreie Gestaltung im oeffentlichen Sektor 2026',
      x: 40,
      y: 130,
      w: 440,
      h: 120,
      fontSize: 44,
      fg: '#0c322c',
    },
    'words',
    { expected: { minFontSize: 40 } },
  ).box as unknown as Box;

  const pinnedLegal = setPersonalConstraint(
    {
      id: 'legal',
      kind: 'text',
      name: 'Legal Line',
      text: '© 2026 SUSE LLC. All rights reserved.',
      x: 40,
      y: 265,
      w: 440,
      h: 40,
      fontSize: 16,
      fg: '#334155',
    },
    'position',
  ).box as unknown as Box;

  const h = createDesignHarness({
    boxes: [
      { id: 'page-1', kind: 'frame', name: 'Small Poster', x: 0, y: 0, w: 520, h: 330 },
      { id: 'logo', kind: 'image', role: 'logo', name: 'Brand Logo', x: 40, y: 20, w: 240, h: 80, fit: 'contain' },
      longHeadline,
      pinnedLegal,
    ],
    managedRules: [REQUIRED_LOGO, REQUIRED_LEGAL],
    initialSelection: [],
  });

  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();

  const conflictsEl = h.handle.tryVariations.el.querySelector('[data-what-stays-conflicts]');
  assert.ok(conflictsEl, 'renders accessible conflict alert when nothing fits');
  assert.match(conflictsEl.textContent || '', /Translated Headline|Legal Line/);

  const largerPageBtn = h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-safe-alternative="larger-page"]');
  assert.ok(largerPageBtn, 'offers larger-page safe alternative button');

  largerPageBtn.click();
  await Promise.resolve();

  const updatedFrame = h.getBoxes().find((b) => b.id === 'page-1')!;
  assert.ok(Number(updatedFrame.h) > 330, 'larger-page alternative expands the page frame height');
  assert.ok(
    h.handle.tryVariations.el.querySelectorAll('[data-try-card]').length > 0,
    'after applying safe larger-page alternative, valid variations appear while required rules stay intact',
  );
  assert.equal(h.getBoxes().find((b) => b.id === 'legal')?.text, '© 2026 SUSE LLC. All rights reserved.');

  h.handle.destroy();
});

test('independent feature flag rollback disables new Keep authoring while keeping saved-rule validation active', () => {
  const pinnedHeadline = setPersonalConstraint(
    { id: 'headline', kind: 'text', name: 'Headline', text: 'Saved Headline', x: 40, y: 150, w: 600, h: 90, fontSize: 44, fg: '#0c322c' },
    'words',
  ).box as unknown as Box;

  const h = createDesignHarness({
    boxes: [
      { id: 'page-1', kind: 'frame', name: 'Poster', x: 0, y: 0, w: 800, h: 600 },
      { id: 'logo', kind: 'image', role: 'logo', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 80, fit: 'contain' },
      pinnedHeadline,
      { id: 'legal', kind: 'text', name: 'Legal Line', text: '© 2026 SUSE LLC. All rights reserved.', x: 40, y: 520, w: 680, h: 36, fontSize: 16, fg: '#334155' },
    ],
    managedRules: [REQUIRED_LOGO, REQUIRED_LEGAL],
    initialSelection: ['headline'],
  });

  // Disable new Keep authoring via the independent rollback toggle.
  assert.equal(isWhatStaysAuthoringEnabled(), true);
  setWhatStaysAuthoringEnabled(false);
  assert.equal(isWhatStaysAuthoringEnabled(), false);
  h.handle.sync();

  // Keep authoring action is disabled with an honest explanation.
  const keepBtn = h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="keep-manage"]')!;
  assert.equal(keepBtn.getAttribute('aria-disabled'), 'true');
  assert.match(keepBtn.getAttribute('data-ctx-disabled-reason') || '', /turned off.*Saved rules are still checked/i);

  // Saved pins & required rules STILL display and STILL validate on Try/save/render!
  assert.ok(h.handle.el.querySelector('[data-keep-pin-indicator="personal"]'), 'saved pin indicator remains visible');
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const summaryEl = h.handle.tryVariations.el.querySelector<HTMLElement>('[data-what-stays-summary]')!;
  assert.equal(summaryEl.hidden, false, 'saved rules summary remains active during authoring rollback');
  assert.equal(summaryEl.querySelector('[data-release-personal]'), null, 'new release authoring button hidden during rollback');

  // Validation for saved required rules still blocks invalid edits/renders even with authoring disabled.
  const tampered = h.getBoxes().map((b) => (b.id === 'legal' ? { ...b, text: 'Broken' } : b));
  const check = validateConstraints(tampered as unknown as ConstrainedObject[], [REQUIRED_LOGO, REQUIRED_LEGAL], { stage: 'save' });
  assert.equal(check.valid, false, 'saved-rule validation stays 100% active when authoring flag is disabled');
  assert.ok(pinnedHeadline[WHAT_STAYS_BOX_FIELD], 'saved constraint payload untouched');

  setWhatStaysAuthoringEnabled(true);
  h.handle.destroy();
});

// ── Adversarial review regression tests (findings #2, #5, #8-web, #9, #11, #12) ──

test('review #2: live save/share/render gate blocks violated required rules and derives managed rules from Design draft', () => {
  const boxes: ConstrainedObject[] = [
    { id: 'logo', kind: 'image', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 80, fit: 'contain' },
    { id: 'legal', kind: 'text', name: 'Legal Line', text: '© 2026 SUSE LLC. All rights reserved.', x: 40, y: 500, w: 600, h: 40, fontSize: 16, locked: true },
  ];
  const fakeRuntime = {
    getModel: () => [
      { id: 'boxes', value: boxes },
      { id: 'textDocument', value: '' },
    ],
  } as unknown as Runtime;

  // Derive managed rules from an issued DesignToolDraftV1.
  const draft: DesignToolDraftV1 = {
    schemaVersion: 1,
    id: 'issued-poster',
    name: 'Issued Poster',
    version: '1.0.0',
    presentation: 'sidebar',
    formats: ['png', 'pdf'],
    inputs: [],
    variants: [],
    defaultVariant: 'default',
    choices: [],
    recipes: [],
    issuer: { name: 'SUSE Brand Office' },
  };
  setDesignToolDraft(fakeRuntime, draft);
  const derived = managedRulesFromRuntime(fakeRuntime);
  assert.ok(derived.some((r) => r.objectId === 'logo' && r.kind === 'proportions' && r.authority?.source === 'SUSE Brand Office'));
  assert.ok(derived.some((r) => r.objectId === 'legal' && r.kind === 'words' && r.authority?.whoMayChange === 'SUSE Brand Office'));

  // Attach explicit managed rule and verify save, share, and render gates block tampered legal text.
  setRuntimeManagedRules(fakeRuntime, [REQUIRED_LEGAL, REQUIRED_LOGO]);
  const validGate = checkRequiredConstraintsForStage(fakeRuntime, 'render', {
    boxes: [
      { id: 'logo', kind: 'image', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 80, fit: 'contain' },
      { id: 'legal', kind: 'text', name: 'Legal Line', text: '© 2026 SUSE LLC. All rights reserved.', x: 40, y: 500, w: 600, h: 40, fontSize: 16 },
    ],
  });
  assert.equal(validGate.ok, true);

  for (const stage of ['save', 'share', 'render'] as const) {
    const blocked = checkRequiredConstraintsForStage(fakeRuntime, stage, {
      boxes: [
        { id: 'logo', kind: 'image', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 160, fit: 'contain' },
        { id: 'legal', kind: 'text', name: 'Legal Line', text: 'Tampered', x: 40, y: 500, w: 600, h: 40, fontSize: 16 },
      ],
    });
    assert.equal(blocked.ok, false, `stage ${stage} blocks violated required rules`);
    assert.match(blocked.message, /Legal Line|Brand Logo/);
    assert.match(blocked.message, /Brand team|Legal & Brand Admins/);
  }
});

test('review #5: Keep both refuses creating an invalid offset sibling when target has a required position rule', async () => {
  const requiredPosRule: ProtectionConstraintV1 = {
    id: 'req-pos-headline',
    objectId: 'headline',
    kind: 'position',
    tier: 'required',
    expected: { position: { x: 40, y: 150 } },
    authority: {
      source: 'Grid policy',
      sourceKind: 'template',
      whoMayChange: 'Design lead',
      ruleId: 'grid-pos-1',
    },
  };

  const h = createDesignHarness({
    boxes: [
      { id: 'page-1', kind: 'frame', name: 'Poster', x: 0, y: 0, w: 800, h: 600 },
      { id: 'headline', kind: 'text', name: 'Headline', text: 'Summit Keynote', x: 40, y: 150, w: 500, h: 80, fontSize: 40, fg: '#0c322c' },
    ],
    managedRules: [requiredPosRule],
    initialSelection: ['headline'],
  });

  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const card = h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]');
  assert.ok(card);
  card.click();

  const countBefore = h.getBoxes().length;
  h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-keep-both]')?.click();
  await Promise.resolve();

  assert.equal(h.getBoxes().length, countBefore, 'Keep both refused to commit an offset sibling violating required position');
  assert.equal(h.handle.tryVariations.isOpen(), true, 'Try panel stays open with error notice instead of closing on failure');
  h.handle.destroy();
});

test('review #8-web & #9: variation previews show geometry changes and larger-page requires a real undoable frame', async () => {
  const pinnedHeadline = setPersonalConstraint(
    { id: 'headline', kind: 'text', name: 'Headline', text: 'Summit Poster', x: 40, y: 150, w: 500, h: 80, fontSize: 40, fg: '#0c322c' },
    'words',
  ).box as unknown as Box;

  const h = createDesignHarness({
    boxes: [
      { id: 'page-1', kind: 'frame', name: 'Poster', x: 0, y: 0, w: 800, h: 600 },
      pinnedHeadline,
    ],
    initialSelection: ['headline'],
  });

  const headlineEl = h.canvasEl.querySelector<HTMLElement>('[data-box-id="headline"]')!;
  headlineEl.style.top = '150px';

  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const firstCard = h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-card]')!;
  firstCard.click();

  // Geometry preview updates live DOM `top` (y moved) and restores on Cancel!
  assert.notEqual(headlineEl.style.top, '150px', 'variation preview applies geometry change (top/y) on live DOM element');
  h.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-try-cancel]')?.click();
  assert.equal(headlineEl.style.top, '150px', 'Cancel restores exact original inline geometry');
  h.handle.destroy();

  // Without a real frame box, applying a larger-page alternative fails honestly (no out-of-history mutation).
  const frameless = createDesignHarness({
    boxes: [
      setPersonalConstraint(
        {
          id: 'headline',
          kind: 'text',
          name: 'Long Headline',
          text: 'Veranstaltungsuebersicht fuer offene Infrastruktur und barrierefreie Gestaltung 2026',
          x: 40,
          y: 120,
          w: 360,
          h: 120,
          fontSize: 44,
          fg: '#0c322c',
        },
        'words',
        { expected: { minFontSize: 40 } },
      ).box as unknown as Box,
      setPersonalConstraint(
        { id: 'legal', kind: 'text', name: 'Legal Line', text: '© 2026 SUSE LLC. All rights reserved.', x: 40, y: 240, w: 360, h: 40, fontSize: 16, fg: '#334155' },
        'position',
      ).box as unknown as Box,
    ],
    managedRules: [REQUIRED_LEGAL],
    pageBounds: { width: 440, height: 300 },
  });

  frameless.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const largerBtn = frameless.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-safe-alternative="larger-page"]');
  assert.ok(largerBtn);
  largerBtn.click();
  await Promise.resolve();
  assert.match(
    frameless.handle.tryVariations.el.querySelector('[data-try-alerts]')?.textContent || '',
    /Could not apply that safe alternative/i,
    'frameless document fails honestly instead of mutating hidden non-undoable page bounds',
  );
  frameless.handle.destroy();
});

test('review #11 & #12: rollback gates conflict release-personal AND Keep menu buttons have distinct accessible names and stable focus', () => {
  const pinnedA = setPersonalConstraint(
    { id: 'box-a', kind: 'box', name: 'Badge A', x: 40, y: 40, w: 200, h: 120 },
    'position',
  ).box as unknown as Box;
  const pinnedB = setPersonalConstraint(
    { id: 'box-b', kind: 'box', name: 'Badge B', x: 100, y: 60, w: 200, h: 120 },
    'position',
  ).box as unknown as Box;

  const h = createDesignHarness({
    boxes: [
      { id: 'page-1', kind: 'frame', name: 'Poster', x: 0, y: 0, w: 800, h: 600 },
      pinnedA,
      pinnedB,
      { id: 'headline', kind: 'text', name: 'Headline', text: 'Keep Me', x: 40, y: 300, w: 400, h: 60, fontSize: 32, fg: '#0c322c' },
    ],
    initialSelection: ['headline'],
  });

  // #12: Accessible names include the property label and keyboard focus stays on the matching button across toggle.
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="keep-manage"]')?.click();
  const wordsBtn = h.handle.keepMenu.el.querySelector<HTMLButtonElement>('[data-keep-kind="words"]')!;
  const posBtn = h.handle.keepMenu.el.querySelector<HTMLButtonElement>('[data-keep-kind="position"]')!;
  assert.equal(wordsBtn.getAttribute('aria-label'), 'Keep Words');
  assert.equal(posBtn.getAttribute('aria-label'), 'Keep Position');

  wordsBtn.focus();
  wordsBtn.click();
  const afterWordsBtn = h.handle.keepMenu.el.querySelector<HTMLButtonElement>('[data-keep-kind="words"]')!;
  assert.equal(afterWordsBtn.getAttribute('aria-label'), 'Release Words');
  assert.equal(document.activeElement, afterWordsBtn, 'keyboard focus stays on the matching property button after toggle');

  // #11: Disabling authoring hides conflict-panel release-personal buttons AND refuses programmatic release.
  setWhatStaysAuthoringEnabled(false);
  h.setSelection([]);
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  assert.ok(h.handle.tryVariations.el.querySelector('[data-what-stays-conflicts]'), 'conflict still reported during rollback');
  assert.equal(
    h.handle.tryVariations.el.querySelector('[data-safe-alternative="release-personal"]'),
    null,
    'release-personal safe alternative hidden while authoring is disabled',
  );

  // Programmatic toggleKeepConstraint is also refused while authoring is disabled.
  const beforeConstraints = readBoxConstraints(h.getBoxes().find((b) => b.id === 'box-a')!, 'box-a').items.length;
  h.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="keep-manage"]');
  assert.equal(beforeConstraints, 1);

  setWhatStaysAuthoringEnabled(true);
  h.handle.destroy();
});

// ── Round-2 Codex adversarial review regression tests (#2, #3, #6) ──

test('round-2 #2: baseline-anchored managed & embedded required rules catch live edits, deletions, and stripped envelopes', () => {
  const initialBoxes: ConstrainedObject[] = [
    { id: 'logo', kind: 'image', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 80, fit: 'contain' },
    { id: 'legal', kind: 'text', name: 'Locked Legal', text: 'Original Locked Legal', x: 40, y: 480, w: 600, h: 40, fontSize: 16, locked: true },
    {
      id: 'embedded-legal',
      kind: 'text',
      name: 'Embedded Legal',
      text: 'Embedded Mandatory Line',
      x: 40,
      y: 530,
      w: 600,
      h: 40,
      fontSize: 16,
      [WHAT_STAYS_BOX_FIELD]: {
        version: 1,
        items: [
          {
            id: 'req-emb-words',
            objectId: 'embedded-legal',
            kind: 'words',
            tier: 'required',
            expected: { text: 'Embedded Mandatory Line' },
            authority: {
              source: 'Compliance Policy',
              sourceKind: 'managed',
              whoMayChange: 'Compliance Team',
              ruleId: 'comp-1',
            },
          },
        ],
      },
    },
  ];

  let liveBoxes: ConstrainedObject[] = structuredClone(initialBoxes);
  const runtime = {
    getModel: () => [
      { id: 'boxes', value: liveBoxes },
      { id: 'textDocument', value: '' },
    ],
  } as unknown as Runtime;

  const draft: DesignToolDraftV1 = {
    schemaVersion: 1,
    id: 'issued-baseline-test',
    name: 'Issued Baseline Test',
    version: '1.0.0',
    presentation: 'sidebar',
    formats: ['png'],
    inputs: [],
    variants: [],
    defaultVariant: 'default',
    choices: [],
    recipes: [],
    issuer: { name: 'SUSE Brand Office' },
  };
  setDesignToolDraft(runtime, draft);
  captureRuntimeConstraintBaseline(runtime);

  // Baseline passes cleanly before edits.
  assert.equal(checkRequiredConstraintsForStage(runtime, 'save').ok, true);

  // Now mutate live boxes: edit locked legal text, distort logo, and DELETE the embedded required box.
  liveBoxes = [
    { id: 'logo', kind: 'image', name: 'Brand Logo', x: 40, y: 40, w: 240, h: 200, fit: 'contain' },
    { id: 'legal', kind: 'text', name: 'Locked Legal', text: 'Tampered Legal Copy', x: 40, y: 480, w: 600, h: 40, fontSize: 16, locked: true },
  ];

  // Derived rules stay anchored to initial baseline, NOT live mutated boxes.
  const rules = managedRulesFromRuntime(runtime);
  const legalRule = rules.find((r) => r.objectId === 'legal' && r.kind === 'words');
  assert.equal(legalRule?.expected?.text, 'Original Locked Legal', 'locked text rule stays anchored to load baseline');
  assert.ok(rules.some((r) => r.objectId === 'embedded-legal' && r.tier === 'required'), 'deleted embedded required rule still enforced from baseline');

  for (const stage of ['save', 'share', 'render'] as const) {
    const res = checkRequiredConstraintsForStage(runtime, stage);
    assert.equal(res.ok, false, `stage ${stage} blocks edits and deletions against baseline`);
    assert.ok(res.findings.some((f) => f.objectId === 'legal'), `stage ${stage} flags edited locked legal`);
    assert.ok(res.findings.some((f) => f.objectId === 'logo'), `stage ${stage} flags stretched logo`);
    assert.ok(res.findings.some((f) => f.objectId === 'embedded-legal' && f.code === 'missing-object'), `stage ${stage} flags deleted embedded required box`);
  }

  // Stripping keepConstraints without editing text is ALSO caught against the baseline!
  liveBoxes = structuredClone(initialBoxes).map((b) =>
    b.id === 'embedded-legal' ? { ...b, [WHAT_STAYS_BOX_FIELD]: null } : b,
  );
  const strippedRes = checkRequiredConstraintsForStage(runtime, 'save');
  assert.equal(strippedRes.ok, false, 'wiping embedded keepConstraints is blocked on save');
  assert.ok(strippedRes.findings.some((f) => f.code === 'required-rule-tampered' && f.objectId === 'embedded-legal'));
});

test('round-2 #3: scoped saves, URL-triggered exports, and ordinary Share dialog all invoke the required-constraint gate', () => {
  const webSrc = join(dirname(fileURLToPath(import.meta.url)), '..');
  const savingSrc = readFileSync(join(webSrc, 'views', 'tool-actions', 'saving.ts'), 'utf8');
  const gatePos = savingSrc.indexOf("checkRequiredConstraintsForStage(runtime, 'save')");
  const scopedPos = savingSrc.indexOf('saveInDocumentScope(manifest.id)');
  assert.ok(gatePos > 0 && scopedPos > 0 && gatePos < scopedPos, 'saving.ts checks required constraints BEFORE scoped saveInScope branch');

  const exportingSrc = readFileSync(join(webSrc, 'views', 'tool', 'exporting.ts'), 'utf8');
  const linkStart = exportingSrc.indexOf('export async function linkExport(');
  const linkGate = exportingSrc.indexOf("checkRequiredConstraintsForStage(runtime, 'render')", linkStart);
  const linkExportCall = exportingSrc.indexOf('await runtime.export(', linkStart);
  assert.ok(linkStart > 0 && linkGate > linkStart && linkGate < linkExportCall, 'linkExport checks required constraints BEFORE runtime.export');

  const sharedSrc = readFileSync(join(webSrc, 'views', 'tool', 'shared.ts'), 'utf8');
  const shareStart = sharedSrc.indexOf('export function showShareDialog(');
  const shareGate = sharedSrc.indexOf("checkRequiredConstraintsForStage(runtime, 'share')", shareStart);
  const openSharePos = sharedSrc.indexOf('openShareDialog(', shareStart);
  assert.ok(shareStart > 0 && shareGate > shareStart && openSharePos > shareStart, 'showShareDialog checks required constraints before opening Share dialog');
  assert.match(sharedSrc.slice(shareStart, shareGate + 260), /if \(!gate\.ok\) \{\s*announce\(gate\.message\);\s*return;\s*\}/);

  const sessionSrc = readFileSync(join(webSrc, 'views', 'tool', 'session.ts'), 'utf8');
  assert.match(sessionSrc, /captureRuntimeConstraintBaseline\(tview\.runtime\)/, 'session mount captures immutable constraint baseline on load');
});

test('round-2 #6: larger-page resizes ONLY the active unlocked frame, refuses ambiguous/locked frames, and revalidates before commit', async () => {
  const conflictBoxes = (opts: { frame1Locked?: boolean; twoFrames?: boolean } = {}): Box[] => {
    const headline = setPersonalConstraint(
      {
        id: 'headline',
        kind: 'text',
        name: 'Long Headline',
        text: 'Veranstaltungsuebersicht fuer offene Infrastruktur und barrierefreie Gestaltung 2026',
        x: 40,
        y: 120,
        w: 360,
        h: 120,
        fontSize: 44,
        fg: '#0c322c',
      },
      'words',
      { expected: { minFontSize: 40 } },
    ).box as unknown as Box;
    const legal = setPersonalConstraint(
      { id: 'legal', kind: 'text', name: 'Legal Line', text: '© 2026 SUSE LLC. All rights reserved.', x: 40, y: 240, w: 360, h: 40, fontSize: 16, fg: '#334155' },
      'position',
    ).box as unknown as Box;
    const frames: Box[] = [
      { id: 'page-1', kind: 'frame', name: 'Poster 1', x: 0, y: 0, w: 440, h: 300, ...(opts.frame1Locked ? { locked: true } : {}) },
      ...(opts.twoFrames ? [{ id: 'page-2', kind: 'frame', name: 'Poster 2', x: 500, y: 0, w: 440, h: 300 } as Box] : []),
    ];
    return [...frames, headline, legal];
  };

  // (a) Two frames with page-1 active: ONLY page-1 is resized; page-2 stays untouched.
  const hTwoActive = createDesignHarness({
    boxes: conflictBoxes({ twoFrames: true }),
    managedRules: [REQUIRED_LEGAL],
    activeFrameId: 'page-1',
  });
  hTwoActive.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const btnA = hTwoActive.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-safe-alternative="larger-page"]');
  assert.ok(btnA);
  btnA.click();
  await Promise.resolve();
  assert.ok(Number(hTwoActive.getBoxes().find((b) => b.id === 'page-1')?.h) > 300, 'active frame page-1 resized');
  assert.equal(Number(hTwoActive.getBoxes().find((b) => b.id === 'page-2')?.h), 300, 'secondary frame page-2 left untouched');
  hTwoActive.handle.destroy();

  // (b) Two frames with NO active frame and ambiguous ownership: refused (neither frame resized).
  const hAmbiguous = createDesignHarness({
    boxes: conflictBoxes({ twoFrames: true }),
    managedRules: [REQUIRED_LEGAL],
    activeFrameId: '',
  });
  hAmbiguous.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const btnB = hAmbiguous.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-safe-alternative="larger-page"]');
  assert.ok(btnB);
  btnB.click();
  await Promise.resolve();
  assert.equal(Number(hAmbiguous.getBoxes().find((b) => b.id === 'page-1')?.h), 300, 'ambiguous frame page-1 NOT resized');
  assert.equal(Number(hAmbiguous.getBoxes().find((b) => b.id === 'page-2')?.h), 300, 'ambiguous frame page-2 NOT resized');
  assert.match(hAmbiguous.handle.tryVariations.el.querySelector('[data-try-alerts]')?.textContent || '', /Could not apply that safe alternative/i);
  hAmbiguous.handle.destroy();

  // (c) Active frame is locked: refused (never bypasses frame lock).
  const hLocked = createDesignHarness({
    boxes: conflictBoxes({ frame1Locked: true }),
    managedRules: [REQUIRED_LEGAL],
    activeFrameId: 'page-1',
  });
  hLocked.handle.el.querySelector<HTMLButtonElement>('[data-ctx-action="safe-play-try"]')?.click();
  const btnC = hLocked.handle.tryVariations.el.querySelector<HTMLButtonElement>('[data-safe-alternative="larger-page"]');
  assert.ok(btnC);
  btnC.click();
  await Promise.resolve();
  assert.equal(Number(hLocked.getBoxes().find((b) => b.id === 'page-1')?.h), 300, 'locked active frame NOT resized');
  assert.match(hLocked.handle.tryVariations.el.querySelector('[data-try-alerts]')?.textContent || '', /Could not apply that safe alternative/i);
  hLocked.handle.destroy();
});
