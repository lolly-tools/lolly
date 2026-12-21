// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for the shared Plan 424 action record registry and local plain-English
 * "How do I" phrase matcher (no LLM, deterministic).
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/action-registry.test.ts
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  collectContextWarnings,
  createActionRegistry,
  isGenericCssFontFamily,
  isMixedSelection,
  missingFontItems,
  namedFontFamilies,
  normalizeLocalQuery,
  parseFontFamilyList,
  resolveActionScope,
  type ActionContext,
  type ActionRecord,
} from './action-registry.ts';
import {
  formatSiblingName,
  generateDeterministicVariations,
} from '../views/try-variations.ts';

function makeContext(overrides: Partial<ActionContext> = {}): ActionContext {
  return {
    toolId: 'design',
    toolName: 'Summit Poster',
    surface: 'design',
    revision: 'rev-1',
    selection: [],
    canUndo: true,
    canRedo: false,
    canEdit: true,
    commands: {
      exportPiece: () => {},
      fitAll: () => {},
      fitSelection: () => {},
      undo: () => {},
      redo: () => {},
      editWords: () => {},
      changeTextSize: () => {},
      changeTextColor: () => {},
      replacePhoto: () => {},
      cropPhoto: () => {},
      fitPhoto: () => {},
      duplicateSelection: () => {},
      alignSelection: () => {},
      openInspector: () => {},
      openTryVariations: () => {},
      openHowDoI: () => {},
      toggleDetails: () => {},
    },
    ...overrides,
  };
}

test('resolveActionScope distinguishes none, text, photo, mixed selection, and utility', () => {
  assert.equal(resolveActionScope(makeContext({ selection: [] })), 'none');
  assert.equal(
    resolveActionScope(makeContext({ selection: [{ id: 't1', kind: 'text', text: 'Hello' }] })),
    'text',
  );
  assert.equal(
    resolveActionScope(makeContext({ selection: [{ id: 'p1', kind: 'image', imageSrc: 'hero.jpg' }] })),
    'photo',
  );
  const mixed = makeContext({
    selection: [
      { id: 't1', kind: 'text', text: 'Hello' },
      { id: 'p1', kind: 'image', imageSrc: 'hero.jpg' },
    ],
  });
  assert.equal(resolveActionScope(mixed), 'selection');
  assert.equal(isMixedSelection(mixed), true);
  assert.equal(resolveActionScope(makeContext({ surface: 'utility', toolId: 'qr-code', toolName: 'QR Code' })), 'utility');
});

test('forScope returns progressive controls matching scope and hides detail tier until expanded', () => {
  const registry = createActionRegistry();

  const noneActions = registry.forScope(makeContext({ selection: [] }), { includeDetails: false });
  const noneIds = noneActions.map((a) => a.record.id);
  assert.ok(noneIds.includes('piece-export'), 'nothing selected includes primary Export');
  assert.ok(noneIds.includes('piece-fit'), 'nothing selected includes Fit piece');
  assert.ok(!noneIds.includes('edit-undo'), 'detail tier hidden when details collapsed');
  assert.ok(!noneIds.includes('text-edit-words'), 'text actions absent when nothing selected');

  const textActions = registry.forScope(
    makeContext({ selection: [{ id: 'h1', kind: 'text', text: 'Summit 2026', fontSize: 56 }] }),
    { includeDetails: false },
  );
  const textIds = textActions.map((a) => a.record.id);
  assert.ok(textIds.includes('text-edit-words'));
  assert.ok(textIds.includes('text-size'));
  assert.ok(textIds.includes('text-colour'));
  assert.ok(!textIds.includes('photo-replace'));

  const photoActions = registry.forScope(
    makeContext({ selection: [{ id: 'img1', kind: 'image', imageSrc: 'photo.png', fit: 'cover' }] }),
    { includeDetails: false },
  );
  const photoIds = photoActions.map((a) => a.record.id);
  assert.ok(photoIds.includes('photo-replace'));
  assert.ok(photoIds.includes('photo-crop'));
  assert.ok(photoIds.includes('photo-fit'));
  assert.ok(!photoIds.includes('text-edit-words'));

  const expandedPhoto = registry.forScope(
    makeContext({ selection: [{ id: 'img1', kind: 'image' }] }),
    { includeDetails: true },
  );
  assert.ok(expandedPhoto.some((a) => a.record.id === 'selection-align'), 'expanded includes detail actions');
});

test('prerequisites enforce locks, conflicting selections, and view-only access without bypassing', async () => {
  const registry = createActionRegistry();
  let mutated = 0;

  // Locked text item refuses edits honestly and never invokes command.
  const lockedCtx = makeContext({
    selection: [{ id: 't1', kind: 'text', name: 'Approved headline', locked: true }],
    commands: {
      ...makeContext().commands,
      changeTextColor: () => { mutated += 1; },
      changeTextSize: () => { mutated += 1; },
    },
  });
  const lockedColor = await registry.execute('text-colour', lockedCtx);
  assert.equal(lockedColor.executed, false);
  assert.equal(lockedColor.availability.available, false);
  if (!lockedColor.availability.available) {
    assert.equal(lockedColor.availability.blockedBy, 'lock');
    assert.match(lockedColor.availability.reason, /locked/i);
  }
  assert.equal(mutated, 0, 'locked command must never execute');

  // Conflicting mixed selection explains why text-only and photo-only commands are unavailable.
  const mixedCtx = makeContext({
    selection: [
      { id: 't1', kind: 'text', text: 'Headline' },
      { id: 'p1', kind: 'image', imageSrc: 'hero.jpg' },
    ],
  });
  const textRes = await registry.execute('text-colour', mixedCtx);
  assert.equal(textRes.executed, false);
  assert.equal(textRes.availability.available, false);
  if (!textRes.availability.available) {
    assert.equal(textRes.availability.blockedBy, 'conflict');
    assert.match(textRes.availability.reason, /mixes different item types/i);
  }

  const photoRes = await registry.execute('photo-replace', mixedCtx);
  assert.equal(photoRes.executed, false);
  assert.equal(photoRes.availability.available, false);
  if (!photoRes.availability.available) {
    assert.equal(photoRes.availability.blockedBy, 'conflict');
    assert.match(photoRes.availability.reason, /photo/i);
  }

  // Multi-text selection refuses single-layer inline words edit honestly.
  const multiText = makeContext({
    selection: [
      { id: 't1', kind: 'text', text: 'One' },
      { id: 't2', kind: 'text', text: 'Two' },
    ],
  });
  const editWords = await registry.execute('text-edit-words', multiText);
  assert.equal(editWords.executed, false);
  assert.equal(editWords.availability.available, false);
});

test('collectContextWarnings surfaces required missing-font, lock, and remote-revision notices', () => {
  const ctx = makeContext({
    revision: 'rev-1',
    currentRevision: () => 'rev-2',
    selection: [
      { id: 't1', kind: 'text', name: 'Hero title', locked: true, fontFamily: 'SUSE Display', fontMissing: true },
    ],
  });
  const warnings = collectContextWarnings(ctx);
  assert.equal(warnings.length, 3);
  assert.ok(warnings.every((w) => w.required === true));
  assert.ok(warnings.some((w) => w.tone === 'lock' && /Hero title/.test(w.text)));
  assert.ok(warnings.some((w) => /SUSE Display/.test(w.text) && /missing/i.test(w.text)));
  assert.ok(warnings.some((w) => /updated elsewhere/i.test(w.text)));
});

test('local plain-English "How do I" matcher resolves everyday phrases without a model', () => {
  const registry = createActionRegistry();
  assert.deepEqual(normalizeLocalQuery('How do I change color?'), ['edit', 'colour']);
  assert.deepEqual(normalizeLocalQuery('make this fit!'), ['fit']);

  // "make this fit" on a photo selection prioritises photo-fit
  const photoCtx = makeContext({ selection: [{ id: 'img1', kind: 'image', fit: 'contain' }] });
  const fitPhotoMatches = registry.matchQuery('make this fit', photoCtx);
  assert.ok(fitPhotoMatches.length > 0);
  assert.equal(fitPhotoMatches[0]!.record.id, 'photo-fit');
  assert.equal(fitPhotoMatches[0]!.availability.available, true);

  // "make this fit" with nothing selected prioritises piece-fit
  const noneFitMatches = registry.matchQuery('make this fit', makeContext({ selection: [] }));
  assert.ok(noneFitMatches.length > 0);
  assert.equal(noneFitMatches[0]!.record.id, 'piece-fit');

  // "change colour" and US spelling "change color" both match text-colour
  const textCtx = makeContext({ selection: [{ id: 't1', kind: 'text', text: 'Hello' }] });
  const ukMatches = registry.matchQuery('change colour', textCtx);
  const usMatches = registry.matchQuery('change color', textCtx);
  assert.equal(ukMatches[0]!.record.id, 'text-colour');
  assert.equal(usMatches[0]!.record.id, 'text-colour');

  // "replace photo" when nothing is selected still matches AND gives an honest unavailability reason
  const replaceWhenEmpty = registry.matchQuery('replace photo', makeContext({ selection: [] }));
  assert.ok(replaceWhenEmpty.length > 0);
  assert.equal(replaceWhenEmpty[0]!.record.id, 'photo-replace');
  assert.equal(replaceWhenEmpty[0]!.availability.available, false);
  if (!replaceWhenEmpty[0]!.availability.available) {
    assert.match(replaceWhenEmpty[0]!.availability.reason, /select a photo/i);
  }
});

test('register allows Plan 426/427 extensions to share the same registry and unregister cleanly', async () => {
  const registry = createActionRegistry();
  let ran = false;
  const custom: ActionRecord = {
    id: 'protect-logo-shape',
    scope: 'selection',
    alsoScopes: ['photo'],
    label: 'Keep logo shape',
    effect: 'Lock aspect ratio while exploring layouts.',
    group: 'contextual',
    keywords: ['protect', 'logo', 'shape', 'keep'],
    phrases: ['keep logo shape', 'protect logo'],
    undoSemantics: 'reversible-toggle',
    availability: () => ({ available: true }),
    run: () => {
      ran = true;
      return { applied: true, mutated: true };
    },
  };
  const off = registry.register(custom);
  assert.equal(registry.get('protect-logo-shape')?.label, 'Keep logo shape');

  const hits = registry.matchQuery('keep logo shape', makeContext({ selection: [{ id: 'p1', kind: 'image' }] }));
  assert.equal(hits[0]?.record.id, 'protect-logo-shape');
  const res = await registry.execute('protect-logo-shape', makeContext({ selection: [{ id: 'p1', kind: 'image' }] }));
  assert.equal(res.executed, true);
  assert.equal(ran, true);

  off();
  assert.equal(registry.get('protect-logo-shape'), undefined);
});

test('generateDeterministicVariations yields up to 3 genuine, repeatable alternatives without mutating input', () => {
  const textCtx = makeContext({
    selection: [{ id: 'h1', kind: 'text', text: 'Summit', fontSize: 48, color: '#0c322c' }],
  });
  const snapshotBefore = JSON.stringify(textCtx.selection);

  const firstRun = generateDeterministicVariations(textCtx);
  const secondRun = generateDeterministicVariations(textCtx);
  assert.equal(firstRun.length, 3);
  assert.deepEqual(firstRun, secondRun, 'variations must be strictly deterministic');
  assert.equal(new Set(firstRun.map((v) => v.id)).size, 3, 'all 3 alternatives are distinct');
  assert.equal(new Set(firstRun.map((v) => v.direction)).size, 3, 'initial round offers 3 distinct directions');
  assert.equal(JSON.stringify(textCtx.selection), snapshotBefore, 'generator never mutates source selection');

  // Refining along a chosen direction produces fresh deterministic alternatives in round 1
  const moreLike = generateDeterministicVariations(textCtx, { direction: 'bold-scale', round: 1 });
  assert.equal(moreLike.length, 3);
  assert.ok(moreLike.every((v) => v.direction === 'bold-scale' && v.round === 1));
  assert.notDeepEqual(moreLike.map((v) => v.id), firstRun.map((v) => v.id));

  // Sibling naming avoids em dashes and stays plain English
  assert.equal(formatSiblingName('Summit Headline', 'Bolder scale'), 'Summit Headline (Bolder scale)');

  // Design with nothing selected or mixed selection returns [] (never fictitious inputPatches)
  assert.deepEqual(generateDeterministicVariations(makeContext({ selection: [] })), []);
  assert.deepEqual(
    generateDeterministicVariations(
      makeContext({
        selection: [
          { id: 'h1', kind: 'text', text: 'Hi' },
          { id: 'p1', kind: 'image' },
        ],
      }),
    ),
    [],
  );

  // Photo variations emit Design's real fit / imgpos / imageFraming fields (never unused crop)
  const photoCtx = makeContext({ selection: [{ id: 'p1', kind: 'image', fit: 'contain' }] });
  const photoVars = generateDeterministicVariations(photoCtx);
  assert.equal(photoVars.length, 3);
  const closer = photoVars.find((v) => v.direction === 'focal-crop')!;
  const patch = closer.patch.boxPatches?.p1;
  assert.ok(patch);
  assert.equal(patch.fit, 'cover');
  assert.equal(patch.imgpos, 'center');
  assert.deepEqual(patch.imageFraming, { x: 50, y: 50, zoom: 120 });
  assert.equal('crop' in patch, false, 'photo patches use real imageFraming, never fictitious crop');

  // Photo already at centred cover with no framing filters out the identical no-op "Fill frame"
  const coverPhotoCtx = makeContext({ selection: [{ id: 'p1', kind: 'image', fit: 'cover', imgpos: 'center', imageFraming: null }] });
  const coverVars = generateDeterministicVariations(coverPhotoCtx);
  assert.equal(coverVars.length, 3);
  assert.equal(coverVars.some((v) => v.id.startsWith('photo-fill-frame')), false, 'no-op Fill frame is filtered out');
  assert.equal(coverVars.some((v) => v.id.startsWith('photo-top-focus')), true, 'replaces filtered no-op with genuine Top focus alternative');

  // Utility variations derive strictly from real declared utilityInputs (no hard-coded QR keys)
  const emptyUtility = makeContext({ surface: 'utility', toolId: 'custom-util', utilityInputs: [] });
  assert.deepEqual(generateDeterministicVariations(emptyUtility), []);
  const realUtility = makeContext({
    surface: 'utility',
    toolId: 'badge-maker',
    utilityInputs: [
      { id: 'shape', label: 'Shape', control: 'select', value: 'pill', options: [{ value: 'pill', label: 'Pill' }, { value: 'square', label: 'Square' }] },
      { id: 'border', label: 'Border', control: 'checkbox', value: false },
      { id: 'padding', label: 'Padding', control: 'range', value: 12, min: 0, max: 40, step: 4 },
    ],
  });
  const utilVars = generateDeterministicVariations(realUtility);
  assert.equal(utilVars.length, 3);
  assert.deepEqual(utilVars[0]!.patch.inputPatches, { shape: 'square' });
  assert.deepEqual(utilVars[1]!.patch.inputPatches, { border: true });
  assert.deepEqual(utilVars[2]!.patch.inputPatches, { padding: 16 });
});

test('advertised keyboard shortcuts match real non-colliding bindings', () => {
  const registry = createActionRegistry();
  assert.equal(registry.get('how-do-i')?.shortcut, 'Alt+/');
  assert.equal(registry.get('how-do-i')?.shortcutKey?.alt, true);
  assert.equal(registry.get('how-do-i')?.shortcutKey?.code, 'Slash');
  assert.equal(registry.get('more-controls')?.shortcut, 'Alt+.');
  assert.equal(registry.get('more-controls')?.shortcutKey?.code, 'Period');
  assert.equal(registry.get('open-inspector')?.shortcut, 'Alt+3');
  assert.equal(registry.get('open-inspector')?.shortcutKey?.code, 'Digit3');
});

test('generic CSS font family keywords never trigger false missing-font warnings while quoted and mixed stacks are parsed accurately', () => {
  for (const kw of [
    'sans',
    'sans-serif',
    'SANS-SERIF',
    'serif',
    'monospace',
    'cursive',
    'fantasy',
    'system-ui',
    'ui-sans-serif',
    'ui-serif',
    'ui-monospace',
    'ui-rounded',
    'emoji',
    'math',
    'fangsong',
    'system-ui, sans-serif',
  ]) {
    assert.equal(isGenericCssFontFamily(kw), true, `${kw} is recognised as a generic CSS font keyword/stack`);
    assert.deepEqual(namedFontFamilies(kw), [], `${kw} has no named font faces`);
    const ctx = makeContext({
      selection: [{ id: 't1', kind: 'text', text: 'Headline', fontFamily: kw, fontMissing: true }],
    });
    assert.equal(missingFontItems(ctx).length, 0, `${kw} never reports as missing font`);
    assert.equal(
      collectContextWarnings(ctx).some((w) => w.id.startsWith('font:')),
      false,
      `${kw} produces no missing-font warning`,
    );
  }

  // Quoted family names like "serif" or 'monospace' are named faces per CSS spec, NOT generics.
  for (const quoted of ['"serif"', "'monospace'"]) {
    const parsed = parseFontFamilyList(quoted);
    assert.equal(parsed[0]?.quoted, true);
    assert.equal(parsed[0]?.generic, false);
    assert.equal(isGenericCssFontFamily(quoted), false, `quoted ${quoted} is treated as a named font face`);
    const ctx = makeContext({
      selection: [{ id: 't-q', kind: 'text', text: 'Headline', fontFamily: quoted, fontMissing: true }],
    });
    assert.equal(missingFontItems(ctx).length, 1);
  }

  // Mixed stack extracts only the named face(s) for missing-font warnings.
  assert.deepEqual(namedFontFamilies('"Missing Font", sans-serif'), ['Missing Font']);
  const mixedStackCtx = makeContext({
    selection: [{ id: 't-mix', kind: 'text', text: 'Headline', fontFamily: '"Missing Font", sans-serif', fontMissing: true }],
  });
  const mixedWarnings = collectContextWarnings(mixedStackCtx);
  assert.ok(mixedWarnings.some((w) => w.id === 'font:Missing Font' && /"Missing Font"/.test(w.text)));

  // Real named font families that are absent still warn as expected.
  assert.equal(isGenericCssFontFamily('SUSE Display'), false);
  const realMissing = makeContext({
    selection: [{ id: 't2', kind: 'text', text: 'Headline', fontFamily: 'SUSE Display', fontMissing: true }],
  });
  assert.equal(missingFontItems(realMissing).length, 1);
  assert.ok(collectContextWarnings(realMissing).some((w) => w.id === 'font:SUSE Display'));
});
