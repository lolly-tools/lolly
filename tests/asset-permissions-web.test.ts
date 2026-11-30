// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { buildInputModel } from '../engine/src/inputs.ts';
import type { Runtime } from '../engine/src/runtime.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { assetRightsRows } from '../shells/web/src/views/assets/details-sheet.ts';
import { formatBadge } from '../shells/web/src/views/picker-format-badge.ts';
import { assetUseNotices, withAssetUseNotices } from '../shells/web/src/lib/asset-use-export.ts';
import { _setExportNoticeSink } from '../shells/web/src/bridge/export-notice.ts';
import { catalogMetadataRef } from '../shells/web/src/bridge/assets.ts';
import { catalogRightsMeta } from '../shells/web/src/bridge/asset-catalog-meta.ts';

const ref = (expires?: string): AssetRef => ({
  id: 'ext/library/partner-mark', source: 'library', type: 'vector', format: 'svg', url: 'data:image/svg+xml,<svg/>',
  meta: { rights: { works: [{
    id: 'ext/library/partner-mark', creators: [{ name: 'Northwind IT', role: 'owner' }],
    rights: [{ declaration: 'LicenseRef-Northwind-Trademark', assertedBy: 'source', evidence: 'catalog-entry', status: 'unparsed' }],
    grants: [{ kind: 'specific-permission', scope: 'Co-branded event material', recipients: ['Lolly Demo'], asserted: true, evidenceRef: 'private-record', ...(expires ? { expires } : {}) }],
  }] } },
});
const model = (asset: AssetRef) => buildInputModel({ inputs: [
  { id: 'logo', type: 'asset', label: 'Logo' },
  { id: 'boxes', type: 'blocks', label: 'Boxes', fields: [{ id: 'image', type: 'asset', label: 'Image' }] },
] }, { initial: { logo: asset, boxes: [{ image: asset }, { image: asset }] } });

test('the existing details rows show the permission, scope and recipients as text', () => {
  const html = assetRightsRows(ref('2027-06-30'), false);
  assert.match(html, /Permission recorded/);
  assert.match(html, /Permission from Northwind IT, until/);
  assert.match(html, /2027/);
  assert.match(html, /Co-branded event material · Lolly Demo/);
  assert.ok(!html.includes('private-record'));
  assert.match(assetRightsRows(ref(), false), /Permission from Northwind IT/);
  const hostile = ref('2027-06-30');
  hostile.meta = { rights: { id: 'x', creators: [{ name: '<img src=x>', role: 'owner' }], rights: [], grants: [{ kind: 'specific-permission', scope: '<script>x</script>', asserted: true }] } };
  const escaped = assetRightsRows(hostile, false);
  assert.match(escaped, /&lt;script&gt;/);
  assert.ok(!escaped.includes('<img src=x>'));
});

test('the existing format badge marks ended terms and feed expiry without disabling selection', () => {
  const ended = formatBadge(ref('2027-06-30'), '2027-07-01');
  assert.match(ended, /class="asset-picker-fmt">SVG · Term ended<\/span>/);
  assert.ok(!ended.includes('disabled'));
  assert.ok(!formatBadge(ref('2027-06-30'), '2027-06-30').includes('Term ended'));
  assert.ok(!formatBadge(ref(), '2027-07-01').includes('Term ended'));
  assert.match(formatBadge({ ...ref(), meta: { expired: true } }, '2027-07-01'), /Term ended/);
});

test('feed expiry reaches both catalog metadata paths beside the original rights record', () => {
  const entry = { id: 'ext/library/partner-mark', type: 'vector' as const, formats: [{ format: 'svg', url: '/mark.svg' }], rights: ref().meta?.rights, expired: true };
  assert.equal(catalogRightsMeta(entry).expired, true);
  const listing = catalogMetadataRef(entry);
  assert.equal(listing.meta?.expired, true);
  assert.equal(listing.meta?.rights, entry.rights);
  assert.equal(catalogMetadataRef({ ...entry, expired: false, meta: { expired: true } }).meta?.expired, undefined);
  assert.deepEqual(catalogRightsMeta({ expired: 'true' }), {});
});

test('asset inputs and repeated block assets produce one dated notice, with no licence evaluation', () => {
  const notices = assetUseNotices(model(ref('2027-06-30')), '2027-07-01');
  assert.equal(notices.length, 1);
  assert.match(notices[0]!, /Term ended · ext\/library\/partner-mark · .*2027/);
  assert.deepEqual(assetUseNotices(model(ref('2027-06-30')), '2027-06-30'), []);
  assert.deepEqual(assetUseNotices(model(ref()), '2027-07-01'), []);
});

test('the web export wrapper reports through the existing sink and returns identical bytes', async () => {
  const dom = new JSDOM('<div></div>');
  const original = new Blob(['unchanged export']);
  let calls = 0;
  const runtime: Pick<Runtime, 'export' | 'getModel'> = {
    getModel: () => model(ref('2000-06-30')),
    export: async () => { calls++; return original; },
  };
  const notices: string[] = [];
  _setExportNoticeSink(line => notices.push(line));
  try {
    const wrapped = withAssetUseNotices(runtime);
    const result = await wrapped.export(dom.window.document.querySelector('div')!, 'svg');
    assert.equal(result, original);
    assert.equal(await result.text(), 'unchanged export');
    assert.equal(calls, 1);
    assert.equal(notices.length, 1);
    assert.match(notices[0]!, /Term ended · ext\/library\/partner-mark · .*2000/);
  } finally { _setExportNoticeSink(null); dom.window.close(); }
});
