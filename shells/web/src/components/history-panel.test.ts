// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { CollabHistoryEntry } from '../lib/collab-history.ts';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost', pretendToBeVisual: true });
Object.assign(globalThis, {
  window: dom.window, document: dom.window.document, Option: dom.window.Option,
  HTMLElement: dom.window.HTMLElement, location: dom.window.location,
});
const { openHistoryPanel } = await import('./history-panel.ts');
const entry = (actor: CollabHistoryEntry['actor'], revision: number): CollabHistoryEntry => ({
  id: `session:${revision}`, documentId: 'session', toolId: 'design', label: `Revision ${revision}`,
  actor, revision, reason: 'checkpoint', at: '2026-10-05T10:00:00Z',
});

test('shared history shows editor names as text with honest fallbacks for older revisions', async () => {
  const container = document.createElement('div'); document.body.append(container);
  const dispose = openHistoryPanel({
    container, state: {} as never,
    collab: {
      scope: 'shared', durability: 'durable', canRestore: false, canSaveCopy: true,
      list: async () => ({ entries: [entry({ id: 'u1', label: '<img src=x> Alex' }, 4),
        entry({ id: 'collab' }, 3), entry({ id: 'guest:link' }, 2), entry({ id: 'deleted-user' }, 1)] }),
      read: async () => null,
    },
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual([...container.querySelectorAll('.revision-history-editor')].map(line => line.textContent), [
      'Edited by <img src=x> Alex', 'Edited by Collaboration', 'Edited by Guest', 'Edited by Unknown editor',
    ]);
    assert.equal(container.querySelector('.revision-history-editor img'), null, 'names cannot inject markup');
  } finally { dispose(); container.remove(); }
});

test('negotiated peer history also identifies the editor', async () => {
  const container = document.createElement('div'); document.body.append(container);
  const dispose = openHistoryPanel({ container, state: {} as never, collaborating: true,
    peer: { list: async () => [entry({ id: 'peer', label: 'Jamie' }, 1)], fetch: async () => ({}) },
  });
  try {
    [...container.querySelectorAll('button')].find(button => button.textContent === 'Load from peer')!.click();
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(container.querySelector('.revision-history-peer .revision-history-editor')?.textContent, 'Edited by Jamie');
  } finally { dispose(); container.remove(); }
});

test('Work versions show their reason, contributors, preview and the Save version form for writers', async () => {
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const container = document.createElement('div'); document.body.append(container);
  const saved: string[] = [];
  let lists = 0;
  const previews: string[] = [];
  const version = (id: string, reason: CollabHistoryEntry['reason'], contributors?: CollabHistoryEntry['contributors'], preview?: string): CollabHistoryEntry => ({
    id, documentId: 'session', toolId: 'design', label: reason === 'named' ? 'Final draft' : 'Spring poster', actor: { id: 'collab' },
    revision: 1, reason, at: '2026-10-08T09:00:00Z', ...(contributors ? { contributors } : {}), ...(preview ? { preview } : {}),
  });
  const dispose = openHistoryPanel({
    container, state: {} as never,
    collab: {
      scope: 'shared', durability: 'durable', canRestore: true, canSaveCopy: true,
      list: async () => { lists++; return { entries: [
        version('ver_named', 'named', [{ id: 'u1', label: 'Ana' }, { id: 'guest' }], 'data:image/png;base64,BBBB'),
        version('ver_restore', 'restore'), version('ver_auto', 'checkpoint', []),
      ] }; },
      read: async () => null,
      preview: async id => { previews.push(id); return 'data:image/png;base64,AAAA'; },
      saveVersion: async label => { saved.push(label); },
    },
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    const rows = [...container.querySelectorAll('.revision-history-entry')];
    assert.deepEqual(rows.map(row => [...row.querySelectorAll('div > span')].map(span => span.textContent)), [
      ['Edited by Ana and Guest', 'Saved version'],
      ['Edited by Collaboration', 'Restored version'],
      ['Edited by Collaboration', 'Automatic version'],
    ]);
    assert.ok(rows.every(row => [...row.querySelectorAll('button')].some(button => button.textContent === 'Preview')));
    assert.deepEqual(previews, [], 'durable collab list rows do not eagerly trigger full version preview renders');
    assert.equal(rows[0]!.querySelector<HTMLImageElement>('.revision-history-thumb')?.hidden, false, 'stored entry.preview renders directly without network fetch');
    assert.equal(rows[1]!.querySelector<HTMLImageElement>('.revision-history-thumb')?.hidden, true);
    const form = container.querySelector<HTMLFormElement>('.revision-history-save')!;
    assert.equal(form.hidden, false);
    form.querySelector('input')!.value = 'Launch';
    form.requestSubmit();
    await new Promise<void>(resolve => setImmediate(resolve));
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(saved, ['Launch']);
    assert.equal(lists, 2, 'saving refreshes the list');
    assert.equal(container.querySelector('.revision-history-status')?.textContent, 'Version saved.');
    [...rows[0]!.querySelectorAll('button')].find(button => button.textContent === 'Preview')!.click();
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(previews, ['ver_named'], 'explicit Preview click loads the full version preview');
    const dialog = document.querySelector('dialog.history-version-preview')!;
    assert.equal(dialog.querySelector('h2')?.textContent, 'Final draft');
    dialog.dispatchEvent(new dom.window.Event('cancel', { cancelable: true }));
  } finally { dispose(); container.remove(); }
});

test('a viewer gets no Save version form and no restore', async () => {
  const container = document.createElement('div'); document.body.append(container);
  const dispose = openHistoryPanel({
    container, state: {} as never,
    collab: {
      scope: 'shared', durability: 'durable', canRestore: false, canSaveCopy: true,
      list: async () => ({ entries: [entry({ id: 'u1', label: 'Alex' }, 1)] }), read: async () => null,
      preview: async () => null, saveVersion: async () => { throw new Error('not offered'); }, restore: async () => { throw new Error('not offered'); },
    },
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(container.querySelector<HTMLFormElement>('.revision-history-save')?.hidden, true);
    [...container.querySelectorAll('button')].find(button => button.textContent === 'Preview')!.click();
    const dialog = document.querySelector('dialog.history-version-preview')!;
    assert.equal([...dialog.querySelectorAll('button')].some(button => button.textContent === 'Restore this version'), false);
    dialog.dispatchEvent(new dom.window.Event('cancel', { cancelable: true }));
  } finally { dispose(); container.remove(); }
});

test('local history renders a connected timeline with grouped header actions, progressive disclosure, smart titles and lazy thumbnails', async () => {
  const container = document.createElement('div'); document.body.append(container);
  const w = window as typeof window & { __toolIndex?: { tools?: Array<{ id: string; name: string }> } };
  const prevIndex = w.__toolIndex;
  w.__toolIndex = { tools: [{ id: 'design', name: 'Design' }] };
  const localEntries = [
    { id: 'rev_3', slot: 'design:1', documentId: 'doc1', parentId: 'rev_2', toolId: 'design', label: 'design', at: '2026-12-19T12:22:00Z', reason: 'automatic' as const, hash: 'h3', bytes: 10, assetRefs: [] },
    { id: 'rev_2', slot: 'design:1', documentId: 'doc1', parentId: 'rev_1', toolId: 'design', label: 'design', milestone: 'Launch approved', at: '2026-12-19T12:10:00Z', reason: 'save' as const, hash: 'h2', bytes: 10, assetRefs: [] },
    { id: 'rev_1', slot: 'design:1', documentId: 'doc1', parentId: null, toolId: 'design', label: 'Autumn campaign', at: '2026-12-17T12:00:00Z', reason: 'automatic' as const, hash: 'h1', bytes: 10, assetRefs: [] },
  ];
  const previewMap = new Map<string, string | null>([
    ['rev_3', 'data:image/png;base64,AAAA'],
    ['rev_2', null],
    ['rev_1', null],
  ]);
  const state = {
    load: async () => null,
    save: async () => {},
    history: {
      list: async () => ({ entries: localEntries }),
      read: async () => ({ __toolId: 'design' }),
      preview: async (id: string) => previewMap.get(id) ?? null,
      name: async () => {},
      recovery: { list: async () => ({ entries: [] }), read: async () => null },
    },
  };
  const dispose = openHistoryPanel({ container, state: state as never, slot: () => 'design:1' });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    await new Promise<void>(resolve => setImmediate(resolve));

    // Header groups Refresh and Close on the right with accessible names.
    const headerActions = container.querySelector('.revision-history-header-actions')!;
    assert.ok(headerActions);
    const headerButtons = [...headerActions.querySelectorAll('button')].map(btn => btn.getAttribute('aria-label'));
    assert.deepEqual(headerButtons, ['Refresh', 'Close']);

    // Footer links sit in a compact footer bar.
    assert.ok(container.querySelector('.revision-history-footer a[href="#/p"]'));

    // Period headers show item counts and wrap entries inside .revision-history-timeline.
    const periods = [...container.querySelectorAll('.revision-history-period')];
    assert.equal(periods.length, 2);
    assert.deepEqual(periods.map(p => p.querySelector('.revision-history-period-count')?.textContent), ['2', '1']);
    assert.ok(periods.every(p => p.querySelector('.revision-history-timeline')));

    // Latest entry is auto-expanded and marked data-latest; older entries start collapsed.
    const rows = [...container.querySelectorAll<HTMLElement>('.revision-history-entry')];
    assert.equal(rows.length, 3);
    assert.equal(rows[0]!.dataset.latest, 'true');
    assert.equal(rows[0]!.dataset.kind, 'automatic');
    assert.equal(rows[1]!.dataset.latest, undefined);
    assert.equal(rows[1]!.dataset.kind, 'milestone');
    const cards = rows.map(row => row.querySelector<HTMLDetailsElement>('.revision-history-card')!);
    assert.deepEqual(cards.map(card => card.open), [true, false, false]);

    // Unnamed "design" creation does not repeat raw "design" in This creation scope.
    const titles = rows.map(row => row.querySelector('.revision-history-title')?.textContent);
    assert.deepEqual(titles, ['Automatic checkpoint', 'Launch approved', 'Autumn campaign']);

    // Only the revision with a stored preview unhides its lazy thumbnail.
    const thumbs = rows.map(row => row.querySelector<HTMLImageElement>('.revision-history-thumb')!);
    assert.equal(thumbs[0]!.hidden, false);
    assert.equal(thumbs[0]!.loading, 'lazy');
    assert.equal(thumbs[1]!.hidden, true);
    assert.equal(thumbs[1]!.hasAttribute('src'), false);

    // Expanding a collapsed row reveals its details and compact icon action toolbar.
    cards[1]!.querySelector('summary')!.click();
    assert.equal(cards[1]!.open, true);
    const toolbar = rows[1]!.querySelector('.revision-history-action-bar')!;
    assert.equal(toolbar.getAttribute('role'), 'toolbar');
    const actionButtons = [...toolbar.querySelectorAll<HTMLButtonElement>('.revision-history-action-btn')];
    assert.deepEqual(actionButtons.map(btn => btn.getAttribute('aria-label')), ['Open as a copy', 'Rename milestone']);
    assert.deepEqual(actionButtons.map(btn => btn.getAttribute('data-tip')), ['Open as a copy', 'Rename milestone']);
    assert.ok(actionButtons.every(btn => !btn.hasAttribute('title')), 'history buttons use Lolly tooltips, not native title');
    actionButtons[0]!.dispatchEvent(new dom.window.FocusEvent('focusin', { bubbles: true }));
    assert.equal(document.querySelector('.lolly-tooltip')?.textContent, 'Open as a copy');
    actionButtons[0]!.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
    const compareToggle = rows[1]!.querySelector<HTMLLabelElement>('.revision-history-action-toggle');
    assert.ok(compareToggle);
    assert.equal(compareToggle.getAttribute('data-tip'), 'Compare');
    assert.equal(compareToggle.hasAttribute('title'), false);
    const compareCheck = compareToggle.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    assert.equal(compareCheck.getAttribute('aria-label'), 'Compare');
    assert.equal(compareCheck.hasAttribute('title'), false);
    compareCheck.checked = true;
    compareCheck.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(container.querySelector<HTMLElement>('.revision-history-compare')?.hidden, false);

    // Switching scope to All history displays the friendly tool badge on every row.
    const scope = container.querySelector<HTMLSelectElement>('.revision-history-scope')!;
    scope.value = 'all';
    scope.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    await new Promise<void>(resolve => setImmediate(resolve));
    const allRows = [...container.querySelectorAll<HTMLElement>('.revision-history-entry')];
    assert.ok(allRows.every(row => [...row.querySelectorAll('.revision-history-badge')].some(b => b.textContent === 'Design')));
    assert.equal(allRows[0]!.querySelector('.revision-history-title')?.textContent, 'Design');
  } finally {
    w.__toolIndex = prevIndex;
    dispose();
    container.remove();
  }
});

test('filtered older results do not get the Latest badge while still expanding the first match', async () => {
  const container = document.createElement('div'); document.body.append(container);
  const olderMilestone = { id: 'rev_old', slot: 'design:1', documentId: 'doc1', parentId: null, toolId: 'design', label: 'design', milestone: 'Initial draft', at: '2026-12-10T10:00:00Z', reason: 'save' as const, hash: 'h0', bytes: 10, assetRefs: [] };
  const newest = { id: 'rev_new', slot: 'design:1', documentId: 'doc1', parentId: 'rev_old', toolId: 'design', label: 'design', at: '2026-12-19T12:00:00Z', reason: 'automatic' as const, hash: 'h1', bytes: 10, assetRefs: [] };
  const state = {
    load: async () => null,
    save: async () => {},
    history: {
      list: async (query?: { milestones?: boolean }) => ({ entries: query?.milestones ? [olderMilestone] : [newest, olderMilestone] }),
      read: async () => ({ __toolId: 'design' }),
      preview: async () => null,
      name: async () => {},
      recovery: { list: async () => ({ entries: [] }), read: async () => null },
    },
  };
  const dispose = openHistoryPanel({ container, state: state as never, slot: () => 'design:1' });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    const firstUnfiltered = container.querySelector<HTMLElement>('.revision-history-entry')!;
    assert.equal(firstUnfiltered.dataset.latest, 'true');
    assert.ok([...firstUnfiltered.querySelectorAll('.revision-history-badge')].some(b => b.textContent === 'Latest'));

    const milestoneCheck = container.querySelector<HTMLInputElement>('.revision-history-filter-check input[type="checkbox"]')!;
    milestoneCheck.checked = true;
    milestoneCheck.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    await new Promise<void>(resolve => setTimeout(resolve, 300));
    await new Promise<void>(resolve => setImmediate(resolve));

    const filteredRow = container.querySelector<HTMLElement>('.revision-history-entry')!;
    assert.equal(filteredRow.querySelector('.revision-history-title')?.textContent, 'Initial draft');
    assert.equal(filteredRow.dataset.latest, undefined, 'filtered older version must not be marked Latest');
    assert.equal([...filteredRow.querySelectorAll('.revision-history-badge')].some(b => b.textContent === 'Latest'), false);
    assert.equal(filteredRow.querySelector<HTMLDetailsElement>('.revision-history-card')?.open, true, 'first matching result still opens for quick action');
  } finally {
    dispose();
    container.remove();
  }
});

test('selecting one version for Compare shows the named banner with Compare with current and Clear comparison', async () => {
  const container = document.createElement('div'); document.body.append(container);
  const entryOne = { id: 'rev_a', slot: 'design:1', documentId: 'doc1', parentId: null, toolId: 'design', label: 'design', milestone: 'Hero draft', at: '2026-12-18T10:00:00Z', reason: 'save' as const, hash: 'ha', bytes: 10, assetRefs: [] };
  const state = {
    load: async () => ({ __toolId: 'design', text: 'live' }),
    save: async () => {},
    history: {
      list: async () => ({ entries: [entryOne] }),
      read: async () => ({ __toolId: 'design', text: 'old' }),
      preview: async () => 'data:image/png;base64,AAAA',
      name: async () => {},
      recovery: { list: async () => ({ entries: [] }), read: async () => null },
    },
  };
  const dispose = openHistoryPanel({
    container,
    state: state as never,
    slot: () => 'design:1',
    currentSnapshot: () => ({ __toolId: 'design', text: 'live' }),
    currentPreview: async () => 'data:image/png;base64,BBBB',
  });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    const check = container.querySelector<HTMLInputElement>('.revision-history-toggle-input')!;
    check.checked = true;
    check.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    await new Promise<void>(resolve => setImmediate(resolve));
    const compare = container.querySelector<HTMLElement>('.revision-history-compare')!;
    assert.equal(compare.hidden, false);
    assert.equal(compare.querySelector('.revision-history-compare-prompt')?.textContent, 'Comparing "Hero draft"');
    const buttons = [...compare.querySelectorAll('button')].map(b => b.textContent);
    assert.ok(buttons.includes('Compare with current'));
    assert.ok(buttons.includes('Clear comparison'));
    assert.ok(compare.textContent?.includes('or pick another version below'));
  } finally {
    dispose();
    container.remove();
  }
});
