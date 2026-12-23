// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { brandPalette, brandSlug, parseCreativeApps, PALETTE_FILES, PLACED_APPS, removeFromCreativeApp, updateCreativeApps } from './creative-apps.ts';

const host = (colors: unknown[], label = 'Demo'): HostV1 => ({
  tokens: { colors: async () => colors, snapshot: async () => ({ system: { label } }) },
}) as unknown as HostV1;
const red = { path: 'color.brand.red', name: 'Red', group: 'Brand', value: '#ff0000' };

test('a brand slug is always a name the desktop app accepts', () => {
  for (const name of ['Lolly Demo', 'Café & Sons', '../../etc', '株式会社', '', `${'a'.repeat(59)} b c`]) assert.match(brandSlug(name), /^[a-z0-9-]{1,60}$/, name);
  assert.equal(brandSlug('Café & Sons'), 'cafe-sons');
  assert.equal(brandSlug('株式会社'), 'brand');
});

test('the palette carries the brand name on one line, and no colours means no palette', async () => {
  const palette = await brandPalette(host([red], 'Two\nlines'));
  assert.match(palette!.gpl, /^GIMP Palette\nName: Two lines\nColumns: 0\n#\n255 {3}0 {3}0\t/);
  assert.equal((await palette!.file('blender')).filename, 'two-lines-blender.zip');
  assert.equal(await brandPalette(host([])), null);
});

test('the apps with a switch are the ones the desktop app knows', () => {
  const { apps } = JSON.parse(readFileSync(new URL('../../../tauri-shared/creative-apps/apps.json', import.meta.url), 'utf8')) as { apps: Array<{ name: string; symbols?: string }> };
  assert.deepEqual([...PLACED_APPS].sort(), apps.map(app => app.name).sort());
  assert.deepEqual(PALETTE_FILES.find(file => file.kind === 'symbols')!.apps, apps.filter(app => app.symbols).map(app => app.name));
});

test('only rows the page understands come through from the desktop app', () => {
  assert.deepEqual(parseCreativeApps([
    { id: 'gimp', name: 'GIMP', state: 'none' }, { id: 'gimp', name: 'GIMP', state: 'root' },
    { id: '<img>', name: 'x', state: 'none' }, { id: 'krita', state: 'none' }, null, 'gimp',
  ]), [{ id: 'gimp', name: 'GIMP', state: 'none', follows: false }]);
  assert.deepEqual(parseCreativeApps({ length: 1 }), []);
});

test('logos that could not be read are kept, and switching off waits for an update to end', async () => {
  const broken = { ...host([red]), assets: { query: async () => { throw new Error('offline'); }, _exportUserAssets: async () => [] } } as unknown as HostV1;
  const palette = (await brandPalette(broken))!;
  const seen: string[] = [];
  const invoke = (async (command: string, args: { appId?: string; brand?: { symbols: unknown; keepSymbols: boolean } }) => {
    if (args.brand) assert.deepEqual([args.brand.symbols, args.brand.keepSymbols], [null, true]);
    await new Promise(resolve => { setTimeout(resolve, 5); });
    seen.push(`${command} ${args.appId ?? ''}`.trim());
    return [{ id: 'gimp', name: 'GIMP', state: 'older', follows: true }, { id: 'krita', name: 'Krita', state: 'older', follows: true }];
  }) as never;
  await Promise.all([updateCreativeApps(invoke, palette), removeFromCreativeApp(invoke, 'krita')]);
  assert.deepEqual(seen, ['creative_apps_detect', 'creative_app_add gimp', 'creative_app_add krita', 'creative_app_remove krita']);
});
