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

test('resolveTemplateSeed falls back deterministically offline for design:brand-starter and carries staged colour', async () => {
  const host = { state: { list: async () => [], load: async () => null, save: async () => {}, delete: async () => {} } } as never;
  setPendingStarterColour('#2F62C9');

  const resolved = await resolveTemplateSeed(host, STARTER_POSTER_TEMPLATE_ID, {
    toolId: STARTER_POSTER_TOOL_ID,
    fetchShipped: async () => null, // simulates offline or missing template fetch
  });

  assert.ok(resolved, 'offline fallback resolves starter poster');
  assert.equal(resolved.toolId, 'design');
  assert.equal(resolved.name, 'Launch poster');
  const boxes = resolved.values.boxes as Array<Record<string, unknown>>;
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
