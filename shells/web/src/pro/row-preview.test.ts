// SPDX-License-Identifier: MPL-2.0
/**
 * A row's preview opens on the page the row states (plan 377), with its size as before.
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/row-preview.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { rowPreviewRoute } from './row-preview.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';

const MANIFEST = { id: 'design', name: 'Design', version: '1.0.0', render: { width: 1920, height: 1080, formats: ['png'] }, inputs: [] } as unknown as ToolManifest;

test('the preview opens on the row\'s stated page', () => {
  const route = rowPreviewRoute({ toolId: 'design', values: { s: 'strip' }, outWidth: 1200, outHeight: 400 }, MANIFEST, { unit: 'px' });
  assert.match(route, /^#\/tool\/design\?/);
  assert.match(route, /&w=1200&h=400&s=strip$/);
  assert.match(rowPreviewRoute({ toolId: 'design', values: { s: 'Page 2' } }, MANIFEST, { unit: 'px' }), /full&s=Page%202$/);
  assert.match(rowPreviewRoute({ toolId: 'design', values: {} }, MANIFEST, { unit: 'px' }), /full$/);
});
