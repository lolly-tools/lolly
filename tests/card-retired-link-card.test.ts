// SPDX-License-Identifier: MPL-2.0
//
// Link Card is retired into Card (plan 385 M6, D8a). Its id stays permanent so
// saved links and sessions keep opening with the original template until the
// person presses "Open in Card". Card covers every export format, size and
// link-card capability under kind "link", while quote and quote-card stay listed.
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
const SKIP = !existsSync(join(COMMUNITY, 'link-card', 'tool.json')) && 'community pack not mounted';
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

test('Link Card is retired into Card, while Quote and Quote Card remain listed (D8a)', { skip: SKIP }, async () => {
  const linkCard = (await load('link-card')).manifest as unknown as Manifest;
  assert.equal(linkCard.deprecated, true);
  assert.equal(linkCard.replacedBy, 'card');
  assert.equal(linkCard.listed, false);
  assert.equal(linkCard.featured, undefined, 'an unlisted tool holds no featured tile');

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

test('Card covers every Link Card export format, size option and core input', { skip: SKIP }, async () => {
  const old = (await load('link-card')).manifest as unknown as Manifest;
  const next = (await load('card')).manifest as unknown as Manifest;

  for (const fmt of old.render.formats) {
    assert.ok(next.render.formats.includes(fmt), `Card exports ${fmt}`);
  }

  const oldSizes = old.inputs.find((i) => i.id === 'layout')?.options ?? [];
  const nextSizes = next.inputs.find((i) => i.id === 'size')?.options ?? [];
  for (const opt of oldSizes) {
    const match = nextSizes.find((o) => o.value === opt.value);
    assert.ok(match, `Card size list includes ${opt.value}`);
    assert.equal(match?.width, opt.width);
    assert.equal(match?.height, opt.height);
  }

  for (const id of ['url', 'heading', 'body', 'siteName', 'image', 'imageFit', 'imageFraming', 'brandLogo', 'logoSize', 'ground', 'ornament', 'contentLayout', 'color', 'background', 'accent']) {
    assert.ok(next.inputs.some((i) => i.id === id), `Card declares ${id}`);
  }
});

test('a saved Link Card link keeps rendering in the original template', { skip: SKIP }, async () => {
  const tool = await load('link-card');
  const { values } = parseUrlState('url=https://lollydemo.example/post&heading=Field+notes&layout=square', tool.manifest as never);
  const rt = await createRuntime(tool as never, baseHost(), values as never);
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated();
    assert.match(html, /class="lc-card /);
    assert.match(html, /lollydemo\.example/);
    assert.match(html, /Field notes/);
    assert.match(html, /data-card-w="1080"/);
  } finally {
    rt.destroy();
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
