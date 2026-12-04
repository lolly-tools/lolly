// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { resolveStartRoute } from '../../lib/design-system/start-route.ts';
import { sourceTiles } from './sources.ts';
import { importLibraryAsset, libraryPickKind } from './library.ts';
import type { StartCtx } from './context.ts';
import type { Candidate } from '../../lib/design-system/tray.ts';

test('Organisation library tile appears only when connected to an instance (plan 387 M2)', () => {
  const disconnected = sourceTiles({ siteReady: false, libraryReady: false } as StartCtx);
  assert.equal(disconnected.some((t) => t.id === 'library'), false);
  const connected = sourceTiles({ siteReady: false, libraryReady: true } as StartCtx);
  assert.equal(connected.some((t) => t.id === 'library'), true);
  assert.equal(connected.length, disconnected.length + 1);
  const route = resolveStartRoute('?source=library');
  assert.equal(route.importOpen, true);
  assert.equal(route.source, 'library');
});

test('libraryPickKind classifies PDF, SVG, font and raster assets and refuses templates', () => {
  assert.equal(libraryPickKind({ id: 'ext/g', type: 'data', format: 'pdf' } as AssetRef), 'pdf');
  assert.equal(libraryPickKind({ id: 'ext/a', type: 'data', format: 'ai' } as AssetRef), 'pdf');
  assert.equal(libraryPickKind({ id: 'inst/m', type: 'vector', format: 'svg' } as AssetRef), 'logo');
  assert.equal(libraryPickKind({ id: 'inst/f', type: 'font', format: 'woff2' } as AssetRef), 'font');
  assert.equal(libraryPickKind({ id: 'inst/p', type: 'raster', format: 'png' } as AssetRef), 'image');
  assert.equal(libraryPickKind({ id: 'inst/t', type: 'template', format: 'json', meta: { toolId: 'pricing' } } as unknown as AssetRef), null);
});

test('picking a library vector keeps its catalog assetId in the persistent tray', async () => {
  const added: Candidate[] = [];
  const notes: string[] = [];
  const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>');
  const start = {
    host: { assets: { bytes: async () => svgBytes } },
    tray: { add: async (items: Candidate[]) => { added.push(...items); return items.length; } },
    trayUi: { open: () => {} },
    candidates: { syncTrayToggle: () => {} },
  } as unknown as StartCtx;
  const ref = {
    id: 'ext/northwind/mark-primary',
    type: 'vector',
    format: 'svg',
    meta: { name: 'Northwind Primary' },
  } as unknown as AssetRef;
  const kind = await importLibraryAsset(start, ref, (m) => notes.push(m));
  assert.equal(kind, 'logo');
  assert.equal(added.length, 1);
  assert.equal(added[0]!.type, 'logo');
  assert.equal(added[0]!.assetId, 'ext/northwind/mark-primary');
  assert.equal(added[0]!.provenance.kind, 'library');
  assert.ok(notes.some((n) => n.includes('Northwind Primary')));
});

test('picking an expired library asset is refused with Term ended notice', async () => {
  const notes: string[] = [];
  const start = {
    host: { assets: { bytes: async () => new Uint8Array() } },
  } as unknown as StartCtx;
  const ref = {
    id: 'ext/northwind/expired-mark',
    type: 'vector',
    format: 'svg',
    meta: { name: 'Old mark', expired: true },
  } as unknown as AssetRef;
  const kind = await importLibraryAsset(start, ref, (m) => notes.push(m));
  assert.equal(kind, null);
  assert.ok(notes.some((n) => n.includes('Term ended')));
});
