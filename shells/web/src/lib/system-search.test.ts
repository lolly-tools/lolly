// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSystemSearchRows, SYSTEM_SEARCH_MAX } from './system-search.ts';

const tools = [
  { id: 'qr-code', name: 'QR Code', description: 'A scannable code' },
  { id: 'design', name: 'Design' },
  { id: 'hidden-tool', name: 'Hidden', listed: false },
];

test('a saved document is titled by its label and opens its own slot', () => {
  const rows = buildSystemSearchRows({
    tools,
    sessions: [{ slot: 'design:1', toolId: 'design', label: 'Launch poster', updatedAt: '2026-12-01T10:00:00Z' }],
    folders: [],
  });
  const row = rows.find(r => r.kind === 'document');
  assert.deepEqual(row, {
    route: '#/tool/design?slot=design%3A1',
    title: 'Launch poster',
    detail: 'Design',
    kind: 'document',
    updated_at: Date.parse('2026-12-01T10:00:00Z'),
  });
});

test('a document with no label falls back to its file name, then to the tool name', () => {
  const rows = buildSystemSearchRows({
    tools,
    sessions: [
      { slot: 'qr-code:1', toolId: 'qr-code', filename: 'badge.svg' },
      { slot: 'qr-code:2', toolId: 'qr-code' },
      { slot: 'gone:1', toolId: 'gone' },
    ],
    folders: [],
  }).filter(r => r.kind === 'document');
  assert.deepEqual(rows.map(r => [r.title, r.detail]), [['badge.svg', 'QR Code'], ['QR Code', '']]);
});

test('internal records never reach the system search', () => {
  const rows = buildSystemSearchRows({
    tools,
    sessions: [
      { slot: '__trash__:design:1', toolId: 'design', label: 'Binned' },
      { slot: '__projectcopy__:1', toolId: 'design', label: 'Copy in flight' },
      { slot: 'design:2', toolId: 'design', label: 'Kept' },
    ],
    folders: [],
  }).filter(r => r.kind === 'document');
  assert.deepEqual(rows.map(r => r.title), ['Kept']);
});

test('documents come newest first, then folders, then listed tools', () => {
  const rows = buildSystemSearchRows({
    tools,
    sessions: [
      { slot: 'design:old', toolId: 'design', label: 'Old', updatedAt: 1000 },
      { slot: 'design:new', toolId: 'design', label: 'New', savedAt: '2026-12-02T00:00:00Z' },
    ],
    folders: [{ id: 'f 1', name: ' Campaign ' }, { id: 'f2', name: '   ' }],
  });
  assert.deepEqual(rows.map(r => r.title), ['New', 'Old', 'Campaign', 'QR Code', 'Design']);
  assert.equal(rows[2]!.route, '#/p/f%201');
  assert.deepEqual(rows[3], { route: '#/tool/qr-code', title: 'QR Code', detail: 'A scannable code', kind: 'tool' });
});

test('every route is one of the app\'s own, and the list is bounded', () => {
  const sessions = Array.from({ length: SYSTEM_SEARCH_MAX + 20 }, (_, n) => ({ slot: `design:${n}`, toolId: 'design', label: `Doc ${n}`, updatedAt: n + 1 }));
  const rows = buildSystemSearchRows({ tools, sessions, folders: [] });
  assert.equal(rows.length, SYSTEM_SEARCH_MAX);
  assert.ok(rows.every(r => r.route.startsWith('#/')));
  assert.equal(rows[0]!.title, `Doc ${SYSTEM_SEARCH_MAX + 19}`);
});
