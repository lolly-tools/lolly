// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import type { ComparisonChange, ComparisonResult } from '@lolly-tools/core/host-v1';
import { humanizeFieldKey, summarizeHistoryDiff } from './history-diff-summary.ts';

function makeResult(changes: ComparisonChange[], equality: ComparisonResult['equality'] = 'different'): ComparisonResult {
  const added = changes.filter(c => c.kind === 'added').length;
  const removed = changes.filter(c => c.kind === 'removed').length;
  const changed = changes.filter(c => c.kind === 'changed').length;
  const moved = changes.filter(c => c.kind === 'moved').length;
  return {
    version: 1,
    before: { id: 'b', kind: 'revision', label: 'Before' },
    after: { id: 'a', kind: 'revision', label: 'After' },
    mode: 'structure',
    options: { ignoreRootMetadata: true },
    equality,
    byteEquality: equality === 'different' ? 'different' : 'equal',
    appearance: 'not-compared',
    completeness: 'complete',
    alignment: 'object-keys-ordered-arrays',
    summary: { added, removed, changed, moved, total: changes.length },
    changes,
    detailsTruncated: false,
    limitations: [],
  };
}

test('humanizeFieldKey formats camelCase, snake_case and known acronyms cleanly', () => {
  assert.equal(humanizeFieldKey('headline'), 'Headline');
  assert.equal(humanizeFieldKey('bgColor'), 'BG color');
  assert.equal(humanizeFieldKey('bg_color'), 'BG color');
  assert.equal(humanizeFieldKey('url'), 'URL');
  assert.equal(humanizeFieldKey('documentDpi'), 'Document DPI');
  assert.equal(humanizeFieldKey('accent-tint'), 'Accent tint');
});

test('Design document changes summarize text edits, layers, layout, style and canvas without leaking text values', () => {
  const before = {
    background: '#ffffff',
    documentDpi: 300,
    boxes: [
      { id: 'h1', name: 'Headline', kind: 'text', text: 'CONFIDENTIAL_OLD', x: 100, y: 100, w: 400, h: 80, fg: '#111111', fontSize: 48 },
      { id: 's1', kind: 'box', x: 0, y: 0, w: 200, h: 200, opacity: 1 },
      { id: 's2', kind: 'shape', x: 10, y: 10, w: 50, h: 50 },
    ],
  };
  const after = {
    background: '#f5f5f5',
    documentDpi: 150,
    boxes: [
      { id: 'h1', name: 'Headline', kind: 'text', text: 'CONFIDENTIAL_NEW', x: 140, y: 100, w: 460, h: 80, fg: '#222222', fontSize: 56 },
      { id: 'img1', kind: 'image', x: 20, y: 20, w: 300, h: 200 },
    ],
  };
  const changes: ComparisonChange[] = [
    { kind: 'changed', before: { path: ['boxes', 0, 'text'] }, after: { path: ['boxes', 0, 'text'] }, beforeValue: 'CONFIDENTIAL_OLD', afterValue: 'CONFIDENTIAL_NEW' },
    { kind: 'changed', before: { path: ['boxes', 0, 'x'] }, after: { path: ['boxes', 0, 'x'] }, beforeValue: '100', afterValue: '140' },
    { kind: 'changed', before: { path: ['boxes', 0, 'w'] }, after: { path: ['boxes', 0, 'w'] }, beforeValue: '400', afterValue: '460' },
    { kind: 'changed', before: { path: ['boxes', 0, 'fg'] }, after: { path: ['boxes', 0, 'fg'] }, beforeValue: '#111111', afterValue: '#222222' },
    { kind: 'changed', before: { path: ['boxes', 0, 'fontSize'] }, after: { path: ['boxes', 0, 'fontSize'] }, beforeValue: '48', afterValue: '56' },
    { kind: 'added', after: { path: ['boxes', 1] } },
    { kind: 'removed', before: { path: ['boxes', 1] } },
    { kind: 'removed', before: { path: ['boxes', 2] } },
    { kind: 'changed', before: { path: ['background'] }, after: { path: ['background'] } },
    { kind: 'changed', before: { path: ['documentDpi'] }, after: { path: ['documentDpi'] } },
  ];
  const summary = summarizeHistoryDiff(before, after, makeResult(changes));
  assert.equal(summary.statusText, '10 changes found');
  const texts = summary.items.map(item => item.text);
  assert.ok(texts.includes('Text changed in "Headline"'));
  assert.ok(texts.includes('Added 1 image'));
  assert.ok(texts.includes('Removed 2 shapes'));
  assert.ok(texts.includes('Moved "Headline"'));
  assert.ok(texts.includes('Resized "Headline"'));
  assert.ok(texts.includes('Background changed'));
  assert.ok(texts.includes('Colour updated'));
  const joined = texts.join('\n');
  assert.doesNotMatch(joined, /CONFIDENTIAL_OLD|CONFIDENTIAL_NEW/);
});

test('nested canvas frames and slides summarize cleanly', () => {
  const before = { canvas: { frames: [{ objects: [{ id: 'o1', kind: 'box', fill: '#000', opacity: 1 }] }] }, slides: [{ id: 'sl1' }] };
  const after = { canvas: { frames: [{ objects: [{ id: 'o1', kind: 'box', fill: '#fff', opacity: 0.5 }] }] }, slides: [{ id: 'sl1' }, { id: 'sl2' }] };
  const changes: ComparisonChange[] = [
    { kind: 'changed', before: { path: ['canvas', 'frames', 0, 'objects', 0, 'fill'] }, after: { path: ['canvas', 'frames', 0, 'objects', 0, 'fill'] } },
    { kind: 'changed', before: { path: ['canvas', 'frames', 0, 'objects', 0, 'opacity'] }, after: { path: ['canvas', 'frames', 0, 'objects', 0, 'opacity'] } },
    { kind: 'added', after: { path: ['slides', 1] } },
  ];
  const summary = summarizeHistoryDiff(before, after, makeResult(changes));
  assert.equal(summary.statusText, '3 changes found');
  assert.deepEqual(summary.items.map(i => i.text), ['Added 1 slide', 'Colour updated', 'Opacity adjusted']);
});

test('flat template tool inputs produce human-readable field summaries and exact 1 change found status', () => {
  const changes: ComparisonChange[] = [
    { kind: 'changed', before: { path: ['headline'] }, after: { path: ['headline'] }, beforeValue: '"Old"', afterValue: '"New"' },
  ];
  const summary = summarizeHistoryDiff({ headline: 'Old' }, { headline: 'New' }, makeResult(changes));
  assert.equal(summary.statusText, '1 change found');
  assert.deepEqual(summary.items, [{ category: 'text', text: 'Headline changed' }]);
});

test('equivalent content reports No differences found with no items', () => {
  const summary = summarizeHistoryDiff({ text: 'same' }, { text: 'same' }, makeResult([], 'equivalent-content'));
  assert.equal(summary.statusText, 'No differences found');
  assert.deepEqual(summary.items, []);
});
