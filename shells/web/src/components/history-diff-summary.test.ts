// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import type { ComparisonChange, ComparisonResult } from '@lolly-tools/core/host-v1';
import { hasIdKeyedCollections, humanizeFieldKey, summarizeHistoryDiff } from './history-diff-summary.ts';

function makeResult(
  changes: ComparisonChange[],
  opts: Partial<Pick<ComparisonResult, 'equality' | 'completeness' | 'detailsTruncated' | 'limitations'>> = {}
): ComparisonResult {
  const equality = opts.equality ?? 'different';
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
    completeness: opts.completeness ?? 'complete',
    alignment: 'object-keys-ordered-arrays',
    summary: { added, removed, changed, moved, total: changes.length },
    changes,
    detailsTruncated: opts.detailsTruncated ?? false,
    limitations: opts.limitations ?? [],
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

test('B1: Design summary never leaks confidential layer names or text content before opt-in disclosure', () => {
  const before = {
    background: '#ffffff',
    documentDpi: 300,
    boxes: [
      { id: 'h1', name: 'CONFIDENTIAL_LAYER', kind: 'text', text: 'CONFIDENTIAL_OLD', x: 100, y: 100, w: 400, h: 80, fg: '#111111', fontSize: 48 },
      { id: 's1', kind: 'box', x: 0, y: 0, w: 200, h: 200, opacity: 1 },
      { id: 's2', kind: 'shape', x: 10, y: 10, w: 50, h: 50 },
    ],
  };
  const after = {
    background: '#f5f5f5',
    documentDpi: 150,
    boxes: [
      { id: 'h1', name: 'CONFIDENTIAL_LAYER_2', kind: 'text', text: 'CONFIDENTIAL_NEW', x: 140, y: 100, w: 460, h: 80, fg: '#222222', fontSize: 56 },
      { id: 'img1', kind: 'image', x: 20, y: 20, w: 300, h: 200 },
    ],
  };
  const changes: ComparisonChange[] = [
    { kind: 'changed', before: { path: ['boxes', 0, 'text'] }, after: { path: ['boxes', 0, 'text'] }, beforeValue: 'CONFIDENTIAL_OLD', afterValue: 'CONFIDENTIAL_NEW' },
    { kind: 'changed', before: { path: ['boxes', 0, 'name'] }, after: { path: ['boxes', 0, 'name'] }, beforeValue: 'CONFIDENTIAL_LAYER', afterValue: 'CONFIDENTIAL_LAYER_2' },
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
  assert.equal(summary.statusText, '11 changes found');
  const texts = summary.items.map(item => item.text);
  assert.ok(texts.includes('Text changed'));
  assert.ok(texts.includes('Added 1 image'));
  assert.ok(texts.includes('Removed 2 shapes'));
  assert.ok(texts.includes('Layer renamed'));
  assert.ok(texts.includes('Moved 1 text layer'));
  assert.ok(texts.includes('Resized 1 text layer'));
  const joined = texts.join('\n');
  assert.doesNotMatch(joined, /CONFIDENTIAL_LAYER|CONFIDENTIAL_OLD|CONFIDENTIAL_NEW/);
});

test('m2: separates fps, timing, slide background, layer rename, and neutral unknown fallback', () => {
  const before = {
    projectFps: 24,
    sequenceTiming: 'a',
    slides: [{ id: 'sl1', background: '#fff', customFlag: false }],
    boxes: [{ id: 'b1', kind: 'box', name: 'A', unknownProp: 1 }],
  };
  const after = {
    projectFps: 60,
    sequenceTiming: 'b',
    slides: [{ id: 'sl1', background: '#000', customFlag: true }],
    boxes: [{ id: 'b1', kind: 'box', name: 'B', unknownProp: 2 }],
  };
  const changes: ComparisonChange[] = [
    { kind: 'changed', before: { path: ['projectFps'] }, after: { path: ['projectFps'] } },
    { kind: 'changed', before: { path: ['sequenceTiming'] }, after: { path: ['sequenceTiming'] } },
    { kind: 'changed', before: { path: ['slides', 0, 'background'] }, after: { path: ['slides', 0, 'background'] } },
    { kind: 'changed', before: { path: ['boxes', 0, 'name'] }, after: { path: ['boxes', 0, 'name'] } },
    { kind: 'changed', before: { path: ['boxes', 0, 'unknownProp'] }, after: { path: ['boxes', 0, 'unknownProp'] } },
  ];
  const summary = summarizeHistoryDiff(before, after, makeResult(changes));
  const texts = summary.items.map(i => i.text);
  assert.ok(texts.includes('Frame rate changed'));
  assert.ok(texts.includes('Timing updated'));
  assert.ok(texts.includes('Background changed'));
  assert.ok(texts.includes('Layer renamed'));
  assert.ok(texts.includes('Details updated'));
  assert.equal(texts.includes('Style updated'), false, 'unknown properties are not misclassified as Style updated');
  assert.equal(texts.includes('Canvas size changed'), false, 'fps is not misclassified as Canvas size changed');
});

test('M5: partial, truncated, and limitation results surface warnings', () => {
  const summary = summarizeHistoryDiff(
    { headline: 'Old' },
    { headline: 'New' },
    makeResult(
      [{ kind: 'changed', before: { path: ['headline'] }, after: { path: ['headline'] } }],
      { completeness: 'partial', detailsTruncated: true, limitations: ['Nested binary payloads were skipped.'] }
    )
  );
  assert.equal(summary.warnings.length, 2);
  assert.match(summary.warnings[0]!, /Only part of the comparison is shown/);
  assert.equal(summary.warnings[1], 'Nested binary payloads were skipped.');
});

test('hasIdKeyedCollections detects any ID-keyed array (including 3d-studio subjects) and rejects positional arrays', () => {
  assert.equal(hasIdKeyedCollections({ boxes: [{ id: 'a' }, { id: 'b' }] }, { boxes: [] }), true);
  assert.equal(hasIdKeyedCollections({ subjects: [{ id: 'cube-1', kind: 'mesh' }] }, { subjects: [] }), true);
  assert.equal(hasIdKeyedCollections({ boxes: [{ x: 1 }, { x: 2 }] }, { boxes: [{ x: 3 }] }), false);
  assert.equal(hasIdKeyedCollections({ headline: 'hi' }, { headline: 'bye' }), false);
});

test('flat template tool inputs produce human-readable field summaries and exact 1 change found status', () => {
  const changes: ComparisonChange[] = [
    { kind: 'changed', before: { path: ['headline'] }, after: { path: ['headline'] }, beforeValue: '"Old"', afterValue: '"New"' },
  ];
  const summary = summarizeHistoryDiff({ headline: 'Old' }, { headline: 'New' }, makeResult(changes));
  assert.equal(summary.statusText, '1 change found');
  assert.deepEqual(summary.items, [{ category: 'text', text: 'Headline changed' }]);
  assert.deepEqual(summary.warnings, []);
});

test('equivalent content reports No differences found with no items', () => {
  const summary = summarizeHistoryDiff({ text: 'same' }, { text: 'same' }, makeResult([], { equality: 'equivalent-content' }));
  assert.equal(summary.statusText, 'No differences found');
  assert.deepEqual(summary.items, []);
});
