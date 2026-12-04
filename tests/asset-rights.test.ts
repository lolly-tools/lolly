// SPDX-License-Identifier: MPL-2.0
/**
 * The `.lolly` credits text, `packCreditsText` in `engine/src/asset-rights.ts`.
 *
 * It moved down from the web shell (plans/82 M4) so a `.lolly` pack and a Lolly Work
 * collection ZIP print one text from one function. These cases moved with it from
 * `shells/web/src/views/lolly-vehicle-rights.test.ts`, unchanged.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assetUse, packCreditsText, readAssetRightsRecord, redistribution } from '../engine/src/asset-rights.ts';
import * as engine from '../engine/src/index.ts';

test('the credits file lists what travelled, what did not, and the reason for each', () => {
  const text = packCreditsText(
    [{ label: 'Lorikeet', id: 'lolly/photo/lorikeet', path: 'assets/catalog/lorikeet.jpg', licence: 'CC BY 4.0', credit: 'Lorikeet by A. Person, CC BY 4.0.', notices: ['Keep this notice.'] }],
    [{ label: 'Brand mark', id: 'suse/logo/primary', reason: 'licence not recorded' }],
  );
  assert.ok(text.includes('Travelled with this file (1):'));
  assert.ok(text.includes('assets/catalog/lorikeet.jpg'), 'each carried work names its file in the zip');
  assert.ok(text.includes('licence: CC BY 4.0'));
  assert.ok(text.includes('credit:  Lorikeet by A. Person, CC BY 4.0.'));
  assert.ok(text.includes('notice:  Keep this notice.'));
  assert.ok(text.includes('Held back (1)'));
  assert.ok(text.includes('reason:  licence not recorded'));
  assert.ok(text.includes('licence: not recorded'), 'a held-back work with no licence says so');
  assert.ok(text.includes('held by: nothing recorded about passing these bytes on'));
});

test('the credits file tells a deployment rule apart from a licence condition', () => {
  // Plan 253 section 11: a catalog lock must not be misrepresented as an extra
  // copyright term on open material.
  const text = packCreditsText([], [
    { label: 'Brand mark', id: 'suse/logo/primary', reason: 'this brand pack is authoritative on this device', kind: 'policy', licence: 'CC BY 4.0' },
    { label: 'Stock photo', id: 'x/stock', reason: 'CC BY-ND 4.0 does not record permission to pass on the source file', kind: 'licence', licence: 'CC BY-ND 4.0' },
  ]);
  assert.ok(text.includes('held by: deployment policy'));
  assert.ok(text.includes('held by: licence condition'));
});

test('the credits file records an inclusion the sender chose, as their choice', () => {
  const text = packCreditsText(
    [{ label: 'Brand mark', id: 'suse/logo/primary', path: 'assets/catalog/mark.svg', includedByChoice: true }],
    [],
  );
  assert.ok(text.includes('included by the sender, who chose to carry bytes held back by default'));
  assert.ok(!text.includes('Held back'), 'nothing is listed as held back when nothing was');
});

test('no catalog work at all writes no credits file', () => {
  assert.equal(packCreditsText([], []), '');
});

test('the credits file is a record, never a clearance', () => {
  const text = packCreditsText([{ label: 'x', id: 'x', path: 'p' }], [{ label: 'y', id: 'y', reason: 'licence not recorded' }]);
  for (const phrase of ['rights cleared', 'legally safe', 'fully cleared', 'copyright verified', 'royalty-free']) {
    assert.ok(!text.toLowerCase().includes(phrase), `never says "${phrase}"`);
  }
});

// ── Round trip: the credits file is a real part of a real file ────────────────

test('the engine barrel carries the credits text and the rights reader', () => {
  assert.equal(engine.packCreditsText, packCreditsText);
  for (const name of ['redistribution', 'ownerPublished', 'assetLicenceDeclaration', 'assetRightsNotices', 'readAssetRightsRecord', 'checkCompanionReadback']) {
    assert.equal(typeof (engine as Record<string, unknown>)[name], 'function', name);
  }
  assert.equal(engine.OWNER_PUBLISHED, 'Owner-published, not an open licence');
});

const permission = (expires?: string) => ({ works: [{
  id: 'ext/library/partner-mark', creators: [{ name: 'Northwind IT', role: 'owner' }],
  rights: [{ declaration: 'LicenseRef-Northwind-Trademark', assertedBy: 'source', evidence: 'catalog-entry', status: 'unparsed' }],
  grants: [{ kind: 'specific-permission', scope: 'Co-branded event material', recipients: ['Lolly Demo'], asserted: true, ...(expires === undefined ? {} : { expires }) }],
}] });

test('a recorded permission in the past reports its holder and term without changing redistribution', () => {
  const meta = { rights: permission('2027-06-30') };
  assert.deepEqual(assetUse(meta, { at: '2027-07-01T00:00:00Z' }), {
    usable: false, judged: true, kind: 'term', until: '2027-06-30', holder: 'Northwind IT',
  });
  assert.deepEqual(redistribution(meta), redistribution({ rights: { works: [{ ...meta.rights.works[0], grants: [] }] } }));
  assert.equal(engine.assetUse, assetUse);
});

test('a permission in the future includes its final whole day', () => {
  const meta = { rights: permission('2027-06-30') };
  for (const at of ['2026-11-30', '2027-06-30T23:59:59.999Z', '2027-07-01T01:59:59.999+02:00']) {
    assert.deepEqual(assetUse(meta, { at }), { usable: true, judged: true, kind: 'term', until: '2027-06-30', holder: 'Northwind IT' });
  }
});

test('without a caller date, or without a readable term, nothing is judged', () => {
  const unjudged = { usable: true, judged: false };
  assert.deepEqual(assetUse({ rights: permission('2027-06-30') }), unjudged);
  assert.deepEqual(assetUse({ expired: true }), unjudged);
  for (const expires of [undefined, '', 'not a date', '2027-02-29', '2027-06-31', '2027-06-30T12:00:00']) {
    assert.deepEqual(assetUse({ rights: permission(expires) }, { at: '2027-07-01' }), unjudged);
  }
  for (const at of ['', 'bad', '2027-02-29']) assert.deepEqual(assetUse({ rights: permission('2026-06-30') }, { at }), unjudged);
  assert.deepEqual(assetUse(undefined, { at: '2027-07-01' }), unjudged);
});

test('the earliest permission term answers and an explicit expiry flag cannot be widened', () => {
  const rights = permission('2027-08-31');
  rights.works[0]!.grants.push({ ...rights.works[0]!.grants[0]!, expires: '2027-06-30T12:00:00+02:00' });
  assert.equal(assetUse({ rights }, { at: '2027-06-30T09:59:59Z' }).usable, true);
  assert.equal(assetUse({ rights }, { at: '2027-06-30T10:00:00.001Z' }).usable, false);
  assert.equal(assetUse({ rights, expired: true }, { at: '2026-11-30' }).usable, false);
  assert.deepEqual(assetUse({ expired: true }, { at: '2026-11-30' }), { usable: false, judged: true, kind: 'expired' });
  assert.deepEqual(assetUse({ expired: 'true' }, { at: '2026-11-30' }), { usable: true, judged: false });
});

test('the reader retains bounded grant facts in both record shapes and drops private pointers', () => {
  const raw = permission('2027-06-30').works[0]!;
  const grant = { ...raw.grants[0]!, purposes: ['event'], territory: 'Northwind region', evidenceRef: '/private/permission.pdf' };
  for (const value of [{ ...raw, grants: [grant] }, { works: [{ ...raw, grants: [grant] }] }]) {
    const read = readAssetRightsRecord(value)!;
    assert.deepEqual(read.grants, [{ ...raw.grants[0]!, purposes: ['event'], territory: 'Northwind region' }]);
    assert.ok(!JSON.stringify(read).includes('evidenceRef'));
  }
  const read = readAssetRightsRecord({ ...raw, grants: Array.from({ length: 20 }, () => ({ ...grant, scope: 'x'.repeat(2000), recipients: Array(40).fill('y'.repeat(400)) })) })!;
  assert.equal(read.grants?.length, 16);
  assert.equal(read.grants?.[0]?.scope.length, 1024);
  assert.equal(read.grants?.[0]?.recipients?.length, 32);
  assert.equal(read.grants?.[0]?.recipients?.[0]?.length, 256);
  assert.deepEqual(readAssetRightsRecord({ ...raw, grants: [null, [], 'bad', { kind: 'other' }, { ...grant, scope: 4 }, { ...grant, asserted: 'true' }] })?.grants, []);
});

test('public licence dates do not become contractual terms', () => {
  const raw = permission('2020-01-01').works[0]!;
  for (const kind of ['public-licence', 'dedication']) {
    const rights = { ...raw, grants: [{ ...raw.grants[0]!, kind }] };
    assert.deepEqual(assetUse({ rights }, { at: '2027-07-01' }), { usable: true, judged: false });
  }
});

test('recordedPermission reads active and lapsed grants and non-owner-published guest marks are held back in packs', () => {
  const rec = engine.recordedPermission(permission('2027-09-30'), { leadBrand: 'Lolly Demo', at: '2026-12-04' });
  assert.ok(rec);
  assert.equal(rec!.status, 'active');
  assert.equal(
    rec!.line,
    'Used under a permission recorded in this catalog: Northwind IT, Co-branded event material, to 30 September 2027. Lolly has not checked the permission.',
  );
  const expired = engine.recordedPermission(permission('2027-09-30'), { leadBrand: 'Lolly Demo', at: '2027-10-01' });
  assert.equal(expired?.status, 'lapsed');
  assert.equal(engine.recordedPermission(permission('2027-09-30'), { leadBrand: 'Other Org', at: '2026-12-04' }), null);

  // Non-owner-published guest mark is held back from a portable pack and CREDITS.txt gives the reason.
  const red = redistribution({ rights: permission('2027-09-30') });
  assert.equal(red.travels, false);
  const credits = packCreditsText([], [{ label: 'Northwind IT', id: 'guests/northwind-it/light', reason: red.reason, kind: red.kind, licence: red.licence }]);
  assert.match(credits, /Held back \(1\)/);
  assert.match(credits, /LicenseRef-Northwind-Trademark is recorded and not yet interpreted/);
});
