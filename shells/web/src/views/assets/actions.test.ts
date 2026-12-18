// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { canConvert, selection } from './actions.ts';
import type { CatCtx } from './context.ts';
import type { DetailsCtx } from './details-context.ts';
import { editingHtml, sidebarHtml, templateUseHash } from './details-controls.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';
const photo = { id: 'photo', type: 'raster', format: 'png' } as AssetRef;
const sound = { id: 'sound', type: 'audio', format: 'wav' } as AssetRef;
const cat = {} as CatCtx;
test('conversion gates the whole selection and refuses unsupported procedural audio', () => {
  assert.equal(canConvert(cat, [photo]), true);
  assert.equal(canConvert(cat, [photo, photo]), true);
  assert.equal(canConvert(cat, [photo, sound]), false);
  assert.equal(canConvert(cat, [{ ...sound, format: 'zzfxm' }]), false);
  assert.equal(canConvert(cat, [{ ...photo, meta: { animated: true } }]), false);
  assert.equal(canConvert(cat, [{ ...photo, original: { url: 'original', format: 'psd' } }]), false);
  assert.equal(canConvert(cat, [{ ...photo, type: 'text', format: 'md' }]), true);
});
test('a missing selected source cannot silently turn into a partial operation', () => {
  const ctx = { selected: new Set(['photo', 'deleted']), assetById: new Map([['photo', photo]]) } as CatCtx;
  assert.deepEqual(selection(ctx), []);
  ctx.selected.delete('deleted');
  assert.deepEqual(selection(ctx), [photo]);
});

// A workspace template is a set of values whose one action is Use (plan 82 M6, F11).
const template = { id: 'inst/sheet1', type: 'template', format: 'json', source: 'library', url: '/inst/sheet1.json',
  meta: { toolId: 'pricing', version: 2, name: 'Partner price sheet' } } as unknown as AssetRef;
const details = (ref: AssetRef, over: Record<string, unknown> = {}) =>
  ({ cat: {} as CatCtx, ref, fav: false, isUser: false, hidden: false, configurable: false, isTextAsset: false, ...over }) as unknown as DetailsCtx;
const acts = (html: string): string[] => [...html.matchAll(/data-act="([^"]+)"/g)].map(m => m[1]!);
test('a workspace template keeps Use, Favourite and Copy link and offers no file actions', () => {
  assert.deepEqual(acts(sidebarHtml(details(template))).sort(), ['fav', 'share', 'use-template']);
  assert.equal(editingHtml(details(template)), '');
  // Copy link joins Use in the inspector's primary row.
  assert.match(sidebarHtml(details(template)), /data-act="share" data-inspector-primary/);
  assert.equal(templateUseHash({ toolId: 'pricing', id: 'inst/sheet1' }), '#/tool/pricing?template=inst%2Fsheet1');
  // A retired template is never offered as a start, and still has no file actions.
  const retired = { ...template, meta: { ...template.meta, retired: true } } as AssetRef;
  assert.deepEqual(acts(sidebarHtml(details(retired))).sort(), ['fav', 'share']);
});
test('an ordinary catalog asset keeps Download and its file actions', () => {
  const html = sidebarHtml(details(photo));
  for (const act of ['download', 'share', 'send', 'prepare', 'fav', 'add-to-project', 'hide']) assert.ok(acts(html).includes(act), act);
  assert.ok(!acts(html).includes('use-template'));
  assert.doesNotMatch(html, /data-inspector-primary/);
});

// A saved tune opens in the music generator; a recording has no recipe to open.
test('a saved tune offers the music generator in Open with, and a recorded file does not', async () => {
  const { routeChoices } = await import('./actions.ts');
  const generator = 'style=sugar&seed=2024&bars=64&bpm=118';
  const made = { id: 'user/tune/1-sugar-2024', type: 'audio', format: 'lofi', url: 'blob:t',
    meta: { name: 'Sugar · C major', lofi: { mood: 'sugar', seed: 2024, generator }, generator } } as unknown as AssetRef;
  const routes = routeChoices(cat, [made]);
  assert.equal(routes.length, 1);
  assert.equal(routes[0]!.label, 'Music generator');
  assert.equal(routes[0]!.hash, `#/music?${generator}`, 'with everything it was made with');
  // A tune saved from a station (or a catalog preset) carries only its style and seed.
  const station = { id: 'user/tune/2-warm-7', type: 'audio', format: 'lofi', url: 'blob:s', meta: { lofi: { mood: 'warm', seed: 7 } } } as unknown as AssetRef;
  assert.equal(routeChoices(cat, [station])[0]!.hash, '#/music?style=warm&seed=7');
  // Recorded audio, an unreadable recipe and a selection of several get no entry.
  assert.deepEqual(routeChoices(cat, [sound]), []);
  assert.deepEqual(routeChoices(cat, [{ ...sound, format: 'lofi', meta: { lofi: { mood: 'nope', seed: 1 } } } as AssetRef]), []);
  assert.deepEqual(routeChoices(cat, [made, station]), []);
});

test('PDF, SVG, AI and PSD assets offer Open in Unpack and hand bytes + catalog id to utility handoff (plan 387 M2)', async () => {
  const { routeChoices, openAssetInUnpack, unpackFormatOf } = await import('./actions.ts');
  const { takePendingUtilityEntry } = await import('../../lib/utility-handoff.ts');
  const pdf = { id: 'ext/library/brand-guide', type: 'document', format: 'pdf', source: 'remote', meta: { name: 'Brand Guide' } } as unknown as AssetRef;
  const svg = { id: 'inst/marks/primary', type: 'vector', format: 'svg', source: 'library', meta: { name: 'Primary mark' } } as unknown as AssetRef;
  const ai = { id: 'user/local/poster-ai', type: 'document', format: 'pdf', original: { url: '/a.ai', format: 'ai' } } as unknown as AssetRef;
  const psd = { id: 'ext/dam/hero', type: 'raster', format: 'png', original: { url: '/h.psd', format: 'psd' } } as unknown as AssetRef;
  for (const ref of [pdf, svg, ai, psd]) {
    const routes = routeChoices(cat, [ref]);
    assert.equal(routes.length, 1);
    assert.equal(routes[0]!.id, 'unpack');
    assert.equal(routes[0]!.label, 'Open in Unpack');
    assert.equal(routes[0]!.hash, '#/unpack');
  }
  assert.equal(unpackFormatOf(photo), null);
  assert.equal(unpackFormatOf(template), null);
  assert.deepEqual(routeChoices(cat, [pdf, svg]), []);

  const payload = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  const host = { assets: { bytes: async () => payload } };
  const file = await openAssetInUnpack(host as unknown as Parameters<typeof openAssetInUnpack>[0], svg);
  assert.equal(file.name, 'Primary mark.svg');
  const pending = takePendingUtilityEntry('unpack');
  assert.ok(pending);
  assert.equal(pending.file.name, 'Primary mark.svg');
  assert.equal(pending.assetId, 'inst/marks/primary');
});

test('Word (.docx) and spreadsheet (.xlsx / .csv / .tsv) assets offer dedicated editor and tool routes', async () => {
  const { routeChoices, canOpen, canConvert } = await import('./actions.ts');
  const { writeDocx, writeXlsxWorkbook } = await import('@lolly/engine');
  const { tryStoreSpecialUpload } = await import('../../lib/special-upload.ts');
  const { executeOfficeAssetRoute, openTabularAssetInTool } = await import('../picker-office.ts');
  const { takePendingDocxFile, takePendingSpreadsheetFile, takePendingToolSeed } = await import('../../lib/drop-router.ts');

  const docxBytes = writeDocx({
    title: 'Board Memo',
    blocks: [{ type: 'heading', level: 1, inlines: [{ type: 'text', text: 'Board Memo' }] }],
  });
  const storedRecords: Array<{ id: string; type: string; format: string; meta: Record<string, unknown> }> = [];
  const uploadHost = {
    assets: {
      async _uploadUserAsset(rec: { id: string; type: string; format: string; blob: Blob; meta: Record<string, unknown> }) {
        storedRecords.push(rec);
      },
      async get(id: string) {
        const rec = storedRecords.find((r) => r.id === id)!;
        return { id: rec.id, type: rec.type, format: rec.format, source: 'user', url: 'blob:docx', meta: rec.meta } as unknown as AssetRef;
      },
    },
  };
  const docxRef = await tryStoreSpecialUpload(
    uploadHost as unknown as Parameters<typeof tryStoreSpecialUpload>[0],
    new File([docxBytes as BlobPart], 'Board Memo.docx'),
  );
  assert.ok(docxRef);
  assert.equal(docxRef.format, 'docx');
  assert.equal(canOpen(cat, [docxRef]), true);
  assert.equal(canConvert(cat, [docxRef]), true);
  assert.deepEqual(
    routeChoices(cat, [docxRef]).map((r) => r.id),
    ['doc-studio', 'write'],
  );

  // Executing Edit in Doc Studio stages the .docx file and title seed.
  await executeOfficeAssetRoute(
    { assets: { bytes: async () => docxBytes } } as unknown as Parameters<typeof executeOfficeAssetRoute>[0],
    docxRef,
    'doc-studio',
  );
  const stagedDocx = takePendingDocxFile();
  assert.ok(stagedDocx);
  assert.equal(stagedDocx.name, 'Board Memo.docx');
  assert.deepEqual(takePendingToolSeed('doc-studio'), { docTitle: 'Board Memo' });

  // Spreadsheet assets offer Open in Spreadsheet and Use in tool...
  const xlsxBytes = writeXlsxWorkbook([
    { name: 'Criteria', rows: [['Criterion', 'Score', 'Evidence'], ['Security', '0.9', 'SOC2 audited']] },
  ]);
  const xlsxRef = { id: 'user/upload/scores', type: 'data', format: 'xlsx', source: 'user', meta: { name: 'Scores.xlsx' } } as unknown as AssetRef;
  assert.deepEqual(
    routeChoices(cat, [xlsxRef]).map((r) => r.id),
    ['spreadsheet', 'use-in-tool'],
  );

  await executeOfficeAssetRoute(
    { assets: { bytes: async () => xlsxBytes } } as unknown as Parameters<typeof executeOfficeAssetRoute>[0],
    xlsxRef,
    'spreadsheet',
  );
  const stagedSheet = takePendingSpreadsheetFile();
  assert.ok(stagedSheet);
  assert.equal(stagedSheet.name, 'Scores.xlsx');

  const opened = await openTabularAssetInTool(
    { assets: { bytes: async () => xlsxBytes } } as unknown as Parameters<typeof openTabularAssetInTool>[0],
    xlsxRef,
    { toolId: 'scorecard' },
  );
  assert.equal(opened, true);
  assert.deepEqual(takePendingToolSeed('scorecard'), {
    criteria: {
      columns: ['Criterion', 'Score', 'Evidence'],
      rows: [['Security', '0.9', 'SOC2 audited']],
    },
  });
});
