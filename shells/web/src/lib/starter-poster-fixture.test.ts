// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStarterPosterFixture,
  OFFLINE_STARTER_POSTER_SVG,
  setPendingStarterColour,
  STARTER_POSTER_FRAME_ID,
  STARTER_POSTER_HEADLINE_ID,
  STARTER_POSTER_TEMPLATE_ID,
  STARTER_POSTER_TOOL_ID,
  starterHeadlineIdOf,
  takePendingStarterColour,
} from './starter-poster-fixture.ts';
import { resolveTemplateSeed } from './template-ref.ts';

test('createStarterPosterFixture returns deterministic offline poster boxes with inline SVG art', () => {
  const first = createStarterPosterFixture();
  const second = createStarterPosterFixture();
  assert.deepEqual(first, second);
  assert.notEqual(first, second, 'each call returns a fresh copy');

  const boxes = first.boxes as Array<Record<string, unknown>>;
  assert.ok(Array.isArray(boxes) && boxes.length >= 4);
  const frame = boxes.find((b) => b.id === STARTER_POSTER_FRAME_ID);
  const title = boxes.find((b) => b.id === STARTER_POSTER_HEADLINE_ID);
  const picture = boxes.find((b) => b.id === 'picture');
  assert.equal(frame?.kind, 'frame');
  assert.equal(title?.kind, 'text');
  assert.equal(picture?.image, OFFLINE_STARTER_POSTER_SVG);
  assert.match(String(picture?.image), /^data:image\/svg\+xml;/);
  assert.equal(starterHeadlineIdOf(boxes), STARTER_POSTER_HEADLINE_ID);
});

test('resolveTemplateSeed falls back deterministically offline for design:brand-starter even when catalog metadata holds empty values {}', async () => {
  const host = { state: { list: async () => [], load: async () => null, save: async () => {}, delete: async () => {} } } as never;
  setPendingStarterColour('#2F62C9');

  // Metadata-only synced catalog entries parse with `values: {}`; offline fetch returns null.
  const resolved = await resolveTemplateSeed(host, STARTER_POSTER_TEMPLATE_ID, {
    toolId: STARTER_POSTER_TOOL_ID,
    templateMeta: [{ id: STARTER_POSTER_TEMPLATE_ID, name: 'Launch poster', category: 'Posters', values: {} }],
    fetchShipped: async () => null,
  });

  assert.ok(resolved, 'offline fallback resolves starter poster despite empty metadata values');
  assert.equal(resolved.toolId, 'design');
  assert.equal(resolved.name, 'Launch poster');
  const boxes = resolved.values.boxes as Array<Record<string, unknown>>;
  assert.ok(Array.isArray(boxes) && boxes.length >= 4, 'fixture boxes are populated');
  const frame = boxes.find((b) => b.id === STARTER_POSTER_FRAME_ID);
  assert.equal(frame?.bg, '#2F62C9', 'carries the colour tried on the greeting');
  assert.equal(takePendingStarterColour(), null, 'staged starter colour is one-shot');
});

test('starterHeadlineIdOf falls back to the largest text box when title id is absent', () => {
  const boxes = [
    { id: 'bg', kind: 'frame' },
    { id: 'kicker', kind: 'text', fontSize: 28 },
    { id: 'hero-copy', kind: 'text', fontSize: 120 },
  ];
  assert.equal(starterHeadlineIdOf(boxes), 'hero-copy');
  assert.equal(starterHeadlineIdOf([]), null);
});
