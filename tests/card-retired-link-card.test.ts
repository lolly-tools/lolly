// SPDX-License-Identifier: MPL-2.0
//
// Link Card is retired into Card (plan 385 M6, D8a) and its community tool
// directory was removed. Card covers every Link Card size and capability under
// kind "link", tool-successors.ts carries Link Card values over, and quote and
// quote-card stay listed.
//
// Run with:
//   node --import ./tests/css-stub.mjs --test tests/card-retired-link-card.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { parseUrlState } from '../engine/src/url-mode.ts';
import { successorHref } from '../shells/web/src/lib/tool-successors.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const SKIP = !existsSync(join(COMMUNITY, 'card', 'tool.json')) && 'community pack not mounted';
const load = (id: string) => loadTool(id, (p) => readFile(join(COMMUNITY, p), 'utf8'));

interface Manifest {
  id: string;
  deprecated?: boolean;
  replacedBy?: string;
  listed?: boolean;
  featured?: unknown;
  render: { formats: string[]; followsCanvasSize?: boolean };
  inputs: Array<{
    id: string;
    type: string;
    default?: unknown;
    options?: Array<{ value: string; width?: number; height?: number; unit?: string }>;
    fields?: Array<{ id: string; default?: unknown }>;
  }>;
}

test('Card, Quote and Quote Card remain active and listed (D8a)', { skip: SKIP }, async () => {
  const card = (await load('card')).manifest as unknown as Manifest;
  assert.notEqual(card.deprecated, true);
  assert.notEqual(card.listed, false);
  assert.equal(card.render.followsCanvasSize, true);

  for (const keptId of ['quote', 'quote-card']) {
    const kept = (await load(keptId)).manifest as unknown as Manifest;
    assert.notEqual(kept.deprecated, true, `${keptId} stays active under D8a`);
    assert.notEqual(kept.listed, false, `${keptId} stays listed under D8a`);
  }
});

test('Card covers Link Card sizes and core inputs', { skip: SKIP }, async () => {
  const next = (await load('card')).manifest as unknown as Manifest;

  const nextSizes = next.inputs.find((i) => i.id === 'size')?.options ?? [];
  for (const [value, width, height] of [['og-horizontal', 1200, 630], ['square', 1080, 1080], ['twitter-summary', 1200, 600]] as const) {
    const match = nextSizes.find((o) => o.value === value);
    assert.ok(match, `Card size list includes ${value}`);
    assert.equal(match?.width, width);
    assert.equal(match?.height, height);
  }

  for (const id of ['url', 'heading', 'body', 'siteName', 'image', 'imageFit', 'imageFraming', 'brandLogo', 'logoSize', 'ground', 'ornament', 'contentLayout', 'color', 'background', 'accent']) {
    assert.ok(next.inputs.some((i) => i.id === id), `Card declares ${id}`);
  }
});

test('Link Card values carry over into Card kind link and render cleanly', { skip: SKIP }, async () => {
  const cardTool = await load('card');
  const href = successorHref('link-card', 'card', {
    url: 'https://www.lollydemo.example/notes/quiet-cards',
    heading: 'Quiet cards across every channel',
    body: 'Fixed rules hold the logo floor and prevent clipping.',
    siteName: 'Lolly Demo',
    layout: 'square',
    brandLogo: true,
    logoSize: 'large',
    imageFit: 'contain',
    imageFraming: { zoom: 130, x: 35, y: 65 },
    ground: 'lead',
    ornament: 'plain',
    contentLayout: 'stack',
  });
  assert.ok(href.startsWith('#/tool/card?kind=link&'));
  const { values } = parseUrlState(href.split('?')[1]!, cardTool.manifest as never);
  const rt = await createRuntime(cardTool as never, baseHost(), values as never);
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated();
    assert.match(html, /data-card-kind="link"/);
    assert.match(html, /data-card-w="1080"/);
    assert.match(html, /data-card-h="1080"/);
    assert.match(html, /data-ornament="plain"/);
    assert.match(html, /lollydemo\.example/);
    assert.match(html, /Quiet cards across every channel/);
    const metrics = JSON.parse(rt.getHydratedText('{{cardMetricsJson}}'));
    assert.equal(metrics.kind, 'link');
    assert.equal(metrics.refused, false);
  } finally {
    rt.destroy();
  }
});
