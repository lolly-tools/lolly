// SPDX-License-Identifier: MPL-2.0
/**
 * Font-registry unit tests - the pure resolution logic that decides WHICH face
 * outlines a run: family-stack parsing, unicode-range coverage, and face/axis
 * selection. The IndexedDB + woff2-decompression halves are exercised
 * end-to-end in the browser (see the export verification), not here.
 *
 * Run directly:  node --test shells/web/src/bridge/font-registry.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFontFamilies, parseUnicodeRange, rangesCover, coverageCount, pickFaces , isFontContentType, genericFontRole } from './font-registry.ts';

// ── genericFontRole ──────────────────────────────────────────────────────────
// Owner rule (2026-08-24): tool text renders in the active brand's faces. When
// a stack's named families all fail to resolve, its CSS generics stand in for
// the brand's own stack for that role (read from --font-brand / --font-mono)
// instead of keeping the <text> fallback a PDF viewer would substitute.

test('generics map to a brand type role; named families and serif decline', () => {
  assert.equal(genericFontRole('monospace'), 'mono');
  assert.equal(genericFontRole('ui-monospace'), 'mono');
  assert.equal(genericFontRole('UI-Monospace'), 'mono');
  assert.equal(genericFontRole('sans-serif'), 'sans');
  assert.equal(genericFontRole('system-ui'), 'sans');
  assert.equal(genericFontRole('ui-sans-serif'), 'sans');
  assert.equal(genericFontRole('serif'), null, 'no brand serif role exists, so serif keeps the <text> fallback');
  assert.equal(genericFontRole('Menlo'), null, 'a named platform face is not a generic');
  assert.equal(genericFontRole('Inter'), null);
});

// ── parseFontFamilies ────────────────────────────────────────────────────────

test('splits a computed font-family stack, unquoted, in cascade order', () => {
  assert.deepEqual(
    parseFontFamilies("'Space Grotesk', Outfit, ui-sans-serif, system-ui"),
    ['Space Grotesk', 'Outfit', 'ui-sans-serif', 'system-ui'],
  );
  assert.deepEqual(parseFontFamilies('"SUSE Mono", ui-monospace'), ['SUSE Mono', 'ui-monospace']);
  assert.deepEqual(parseFontFamilies('Inter'), ['Inter']);
  assert.deepEqual(parseFontFamilies(undefined), []);
  assert.deepEqual(parseFontFamilies('  '), []);
});

test('a comma inside a quoted family name does not split it', () => {
  assert.deepEqual(parseFontFamilies(`"Ye Olde, Face", serif`), ['Ye Olde, Face', 'serif']);
});

// ── parseUnicodeRange / rangesCover ──────────────────────────────────────────

test('parses the three unicode-range forms: range, single, wildcard', () => {
  assert.deepEqual(parseUnicodeRange('U+0-7F'), [[0x0, 0x7f]]);
  assert.deepEqual(parseUnicodeRange('U+2212'), [[0x2212, 0x2212]]);
  assert.deepEqual(parseUnicodeRange('U+4??'), [[0x400, 0x4ff]]);
  assert.deepEqual(parseUnicodeRange('U+0-FF, U+131, U+152-153'), [[0, 0xff], [0x131, 0x131], [0x152, 0x153]]);
  assert.deepEqual(parseUnicodeRange(''), []);
  assert.deepEqual(parseUnicodeRange(undefined), []);
});

test('coverage: latin subset covers ASCII, not latin-ext; whitespace ignored', () => {
  const latin = parseUnicodeRange('U+0000-00FF');
  assert.equal(rangesCover(latin, 'Hello World'), true);
  assert.equal(rangesCover(latin, 'Ærø'), true);          // U+00C6/U+00F8 are in latin
  assert.equal(rangesCover(latin, 'Ĳsselmeer'), false);   // U+0132 is latin-ext
  assert.equal(rangesCover(latin, 'привет'), false);      // cyrillic
});

test('an empty range list means an unsubsetted face - covers everything', () => {
  assert.equal(rangesCover([], 'anything 漢字 ✓'), true);
});

test('astral codepoints are read whole (surrogate pairs), not per unit', () => {
  const bmp = parseUnicodeRange('U+0000-FFFF');
  assert.equal(rangesCover(bmp, '😀'), false); // U+1F600 sits above the BMP
});

test('coverageCount ranks faces by how much of the run they can draw', () => {
  const latin = parseUnicodeRange('U+0000-00FF');
  const ext   = parseUnicodeRange('U+0100-024F');
  assert.equal(coverageCount(latin, 'Łódź'), 2);   // ó, d
  assert.equal(coverageCount(ext,   'Łódź'), 2);   // Ł, ź
  assert.equal(coverageCount(latin, 'Hello World'), 10);  // the space doesn't count
  assert.equal(coverageCount(ext,   'Hello World'), 0);
  assert.equal(coverageCount([],    'Łódź'), 4);   // unsubsetted face draws it all
});

// ── pickFaces ────────────────────────────────────────────────────────────────

// The registry's own face shape: pickFaces is generic over any face with a weight,
// a style and a range, and these cases also tell faces apart by asset id.
type Face = { assetId: string; staticUrl: string; weight: string; style: string; unicodeRange: string };
const face = (o: Partial<Face>): Face => ({
  assetId: 'a', staticUrl: '', weight: '400', style: 'normal', unicodeRange: '', ...o,
} as Face);

const LATIN = 'U+0000-00FF';
const EXT   = 'U+0100-024F';

test('a variable face carries the run weight as a wght axis', () => {
  const chain = pickFaces([face({ weight: '100 900' })], { fontFamily: 'X', fontWeight: '700' }, 'Hi');
  assert.equal(chain.length, 1);
  assert.deepEqual(chain[0]!.variations, ['wght=700']);
});

test('the wght axis is clamped to the face range', () => {
  const f = [face({ weight: '300 600' })];
  assert.deepEqual(pickFaces(f, { fontFamily: 'X', fontWeight: '900' }, 'Hi')[0]!.variations, ['wght=600']);
  assert.deepEqual(pickFaces(f, { fontFamily: 'X', fontWeight: '100' }, 'Hi')[0]!.variations, ['wght=300']);
});

test('static faces: the nearest weight wins and the other weights are dropped', () => {
  const faces = [face({ assetId: 'r', weight: '400' }), face({ assetId: 'b', weight: '700' })];
  const bold = pickFaces(faces, { fontFamily: 'X', fontWeight: '600' }, 'Hi');
  assert.deepEqual(bold.map(c => c.face.assetId), ['b']);   // never falls back into regular
  assert.equal(bold[0]!.variations, undefined);
  assert.deepEqual(pickFaces(faces, { fontFamily: 'X', fontWeight: '500' }, 'Hi').map(c => c.face.assetId), ['r']);
  assert.deepEqual(pickFaces(faces, { fontFamily: 'X' }, 'Hi').map(c => c.face.assetId), ['r']); // default 400
});

test('a static family keeps BOTH subsets of the chosen weight in the chain', () => {
  const faces = [
    face({ assetId: 'r-latin', weight: '400', unicodeRange: LATIN }),
    face({ assetId: 'r-ext',   weight: '400', unicodeRange: EXT }),
    face({ assetId: 'b-latin', weight: '700', unicodeRange: LATIN }),
    face({ assetId: 'b-ext',   weight: '700', unicodeRange: EXT }),
  ];
  assert.deepEqual(
    pickFaces(faces, { fontFamily: 'X', fontWeight: '700' }, 'Łódź').map(c => c.face.assetId).sort(),
    ['b-ext', 'b-latin'],
  );
});

test('the chain leads with the face covering most of the run', () => {
  const faces = [
    face({ assetId: 'latin', weight: '100 900', unicodeRange: LATIN }),
    face({ assetId: 'ext',   weight: '100 900', unicodeRange: EXT }),
  ];
  // Pure ASCII: the ext subset draws nothing, so it never enters the chain.
  assert.deepEqual(pickFaces(faces, { fontFamily: 'X' }, 'Hello').map(c => c.face.assetId), ['latin']);
  // Mostly ext: ext leads, latin follows for the ASCII tail.
  assert.deepEqual(pickFaces(faces, { fontFamily: 'X' }, 'ĲĲĲa').map(c => c.face.assetId), ['ext', 'latin']);
  // A mixed run keeps both - the disjoint subsets each carry half of "Łódź".
  assert.equal(pickFaces(faces, { fontFamily: 'X' }, 'Łódź').length, 2);
});

test('every face in the chain carries its own axis settings', () => {
  const faces = [
    face({ assetId: 'latin', weight: '100 900', unicodeRange: LATIN }),
    face({ assetId: 'ext',   weight: '100 900', unicodeRange: EXT }),
  ];
  for (const c of pickFaces(faces, { fontFamily: 'X', fontWeight: '600' }, 'Łódź')) {
    assert.deepEqual(c.variations, ['wght=600']);
  }
});

test('italic runs never borrow an upright face (they would un-slant silently)', () => {
  const faces = [face({ weight: '100 900', style: 'normal' })];
  assert.deepEqual(pickFaces(faces, { fontFamily: 'X', fontStyle: 'italic' }, 'Hi'), []);
  assert.deepEqual(pickFaces(faces, { fontFamily: 'X', fontStyle: 'oblique' }, 'Hi'), []);
  assert.equal(pickFaces(faces, { fontFamily: 'X', fontStyle: 'normal' }, 'Hi').length, 1);
});

test('an italic face serves an italic run', () => {
  const faces = [face({ assetId: 'i', weight: '400', style: 'italic' })];
  assert.equal(pickFaces(faces, { fontFamily: 'X', fontStyle: 'italic' }, 'Hi')[0]!.face.assetId, 'i');
});

test('a run no face can draw yields an empty chain (caller keeps <text>)', () => {
  const faces = [face({ weight: '100 900', unicodeRange: LATIN })];
  assert.deepEqual(pickFaces(faces, { fontFamily: 'X' }, '漢字'), []);
});

// ── isFontContentType - the SPA-fallback trap ────────────────────────────────
// A dev/dist server answers a MISSING /catalog font with 200 text/html (SPA
// fallback), so "resp.ok" alone would mint an HTML page as a font. This pure
// predicate is what keeps that out of the registry.
test('isFontContentType rejects HTML/SPA-fallback responses and accepts font types', () => {
  assert.equal(isFontContentType('text/html; charset=utf-8'), false);
  assert.equal(isFontContentType('text/plain'), false);
  assert.equal(isFontContentType('application/xhtml+xml'), false);
  assert.equal(isFontContentType(''), false);
  assert.equal(isFontContentType('font/ttf'), true);
  assert.equal(isFontContentType('font/woff2'), true);
  assert.equal(isFontContentType('application/octet-stream'), true);
});

// Defect (2026-11-07): the registry was built once and kept, so a face a page declared
// later (a Sandbox pen's own @font-face, copied into the export mirror) was never found,
// and an outlined export fell back to live text in a family the reader did not have.
test('a face added to the page after the registry was built starts a new generation', async () => {
  const { documentFontsKey, fontRegistryGeneration, resolveVectorFont } = await import('./font-registry.ts');
  assert.equal(documentFontsKey(null), '');
  const a = { family: 'A', weight: '400', style: 'normal' };
  assert.equal(documentFontsKey([a]), documentFontsKey([a]), 'the same faces give the same key');
  assert.notEqual(documentFontsKey([a]), documentFontsKey([{ ...a, weight: '700' }]));
  // A rule whose src changes is a new FontFace with the same family, weight and style.
  assert.notEqual(documentFontsKey([a]), documentFontsKey([{ ...a }]), 'a replaced face changes the key');
  const g = globalThis as { document?: unknown };
  const saved = g.document;
  const fonts = [{ family: 'SUSE', weight: '100 900', style: 'normal' }];
  g.document = { fonts, styleSheets: [] };
  try {
    const style = { fontFamily: 'serif', fontWeight: '400', fontStyle: 'normal' };
    await resolveVectorFont(style, 'x');
    const built = fontRegistryGeneration();
    await resolveVectorFont(style, 'x');
    assert.equal(fontRegistryGeneration(), built, 'the same faces keep the registry');
    fonts.push({ family: 'PenFace', weight: '100 900', style: 'normal' });
    await resolveVectorFont(style, 'x');
    assert.equal(fontRegistryGeneration(), built + 1, 'a new face rebuilds the registry');
  } finally {
    g.document = saved;
  }
});

test('pack families shadow platform faces and personal families shadow the whole pack family', async () => {
  const { fontFacesFromAssets, selectFontFaces } = await import('../../../../engine/src/font-assets.ts');
  const { registryWithPackFonts } = await import('./font-registry.ts');
  const { faces } = fontFacesFromAssets([{
    id: 'demo/font/northwind', type: 'font',
    formats: [{ format: 'ttf', url: '/catalog/fonts/northwind.ttf', checksum: 'sha256-fixture' }],
    meta: { family: 'Northwind', weight: '100 900', style: 'normal' },
  }]);
  const platform = { northwind: [face({ staticUrl: '/fonts/platform.ttf', assetId: '' })] };
  const system = new Map([['northwind', [face({ assetId: 'user/fonts/northwind' })]]]);
  const packed = registryWithPackFonts(platform, new Map(), faces, false).get('northwind')!;
  assert.equal(packed[0]!.pack?.id, 'demo/font/northwind');
  assert.deepEqual(pickFaces(packed, { fontWeight: '650' }, 'Aa')[0]!.variations, ['wght=650']);
  const personal = registryWithPackFonts(platform, system, faces, false).get('northwind')!;
  assert.deepEqual(personal.map(item => item.assetId), ['user/fonts/northwind']);
  const managed = registryWithPackFonts(platform, system, faces, true).get('northwind')!;
  assert.equal(managed[0]!.pack?.id, 'demo/font/northwind');
  const release = [face({ assetId: 'release/font/northwind' })];
  assert.deepEqual(selectFontFaces({ release, platform: managed }), release);
  assert.deepEqual(registryWithPackFonts(platform, new Map(), [], false).get('northwind'), platform.northwind);
});

test('a later registered family reports the missing first family without substring matching', async () => {
  const { PLATFORM_FACES, bustFontRegistry, resolveVectorFont } = await import('./font-registry.ts');
  PLATFORM_FACES.northwind = [face({ assetId: '', staticUrl: '/fonts/northwind.ttf' })];
  bustFontRegistry();
  try {
    const resolved = await resolveVectorFont({ fontFamily: 'Absent, Northwind', fontWeight: '400' }, 'Harbour');
    assert.equal(resolved?.face?.family, 'Northwind');
    assert.equal(resolved?.url, '/fonts/northwind.ttf');
    assert.equal(resolved?.reportWhy, 'no-file');
    assert.equal(await resolveVectorFont({ fontFamily: 'Northwindish' }, 'Harbour'), null);
  } finally { delete PLATFORM_FACES.northwind; bustFontRegistry(); }
});

test('a family outside its declared character range reports no-glyph', async () => {
  const { PLATFORM_FACES, bustFontRegistry, resolveVectorFont } = await import('./font-registry.ts');
  PLATFORM_FACES.northwind = [face({ assetId: '', staticUrl: '/fonts/northwind.ttf', unicodeRange: 'U+0000-00FF' })];
  PLATFORM_FACES.harbour = [face({ assetId: '', staticUrl: '/fonts/harbour.ttf' })];
  bustFontRegistry();
  try {
    const resolved = await resolveVectorFont({ fontFamily: 'Northwind, Harbour', fontWeight: '400' }, '漢');
    assert.equal(resolved?.face?.family, 'Harbour');
    assert.equal(resolved?.reportWhy, 'no-glyph');
  } finally { delete PLATFORM_FACES.northwind; delete PLATFORM_FACES.harbour; bustFontRegistry(); }
});

// Plan 376 M5: a face with no file. Harbour Sans (the platform Outfit file under an
// invented name) is the stand-in a pack gives for Arial.
test('the vector registry draws a family with no file from its stand-in, keeps a family\'s own file, and finds nothing for neither', async t => {
  const { readFileSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const { registerPackFonts } = await import('../lib/register-pack-fonts.ts');
  const { fontStandIns, fontFacesFromAssets } = await import('../../../../engine/src/font-assets.ts');
  const { withStandInFaces, PLATFORM_FACES, bustFontRegistry, resolveVectorFont } = await import('./font-registry.ts');
  const { createTextReport, textReportLines } = await import('../../../../engine/src/export-text-report.ts');
  const { recordTextEmission } = await import('./export-text-report.ts');
  const bytes = readFileSync(new URL('../../public/fonts/Outfit[wght].ttf', import.meta.url));
  const rows = [{
    id: 'demo/font/harbour-sans', type: 'font',
    formats: [{ format: 'ttf', url: 'https://instance.invalid/catalog/fonts/harbour.ttf', checksum: `sha256-${createHash('sha256').update(bytes).digest('base64')}` }],
    meta: { family: 'Harbour Sans', weight: '100 900', style: 'normal', standsInFor: ['Arial', 'Northwind'] },
  }];
  // The pure merge: an own face anywhere wins, the stand-in fills only an empty family.
  const standIns = fontStandIns(fontFacesFromAssets(rows).faces);
  const merged = withStandInFaces(new Map([['northwind', [face({ assetId: '', staticUrl: '/fonts/northwind.ttf' })]]]), standIns);
  assert.equal(merged.get('northwind')![0]!.staticUrl, '/fonts/northwind.ttf');
  assert.equal(merged.get('arial')![0]!.standIn, 'Harbour Sans');
  assert.equal(merged.get('arial')![0]!.pack?.id, 'demo/font/harbour-sans');
  assert.equal(merged.has('georgia'), false);

  t.mock.method(globalThis, 'fetch', async () => new Response(bytes, { headers: { 'content-type': 'font/ttf' } }));
  PLATFORM_FACES.northwind = [face({ assetId: '', staticUrl: '/fonts/northwind.ttf' })];
  registerPackFonts(rows);
  bustFontRegistry();
  try {
    const arial = await resolveVectorFont({ fontFamily: 'Arial, sans-serif', fontWeight: '650', fontStyle: 'normal' }, 'Harbour');
    assert.equal(arial?.standIn, 'Harbour Sans');
    assert.equal(arial?.face?.family, 'Arial', 'the receipt keeps the family the design asked for');
    assert.equal(arial?.face?.file, rows[0]!.formats[0]!.url);
    assert.deepEqual(arial?.variations, ['wght=650']);
    const own = await resolveVectorFont({ fontFamily: 'Northwind', fontWeight: '400', fontStyle: 'normal' }, 'Harbour');
    assert.equal(own?.url, '/fonts/northwind.ttf');
    assert.equal(own?.standIn, undefined, 'a family with a file of its own draws it');
    assert.equal(await resolveVectorFont({ fontFamily: 'Georgia', fontWeight: '400', fontStyle: 'normal' }, 'Harbour'), null, 'no file and no stand-in keeps the caller\'s fallback');
    const report = createTextReport('outline');
    recordTextEmission(report, 'Arial, sans-serif', 'outlined', arial);
    recordTextEmission(report, 'Northwind', 'outlined', own);
    assert.deepEqual(textReportLines(report.report()), ['Arial is drawn with Harbour Sans, the stand-in this design system gives.']);
  } finally { delete PLATFORM_FACES.northwind; registerPackFonts([]); bustFontRegistry(); }
});

test('a raster export says the stand-in notice for each family its shown text asks for', async t => {
  const { JSDOM } = await import('jsdom');
  const { registerPackFonts } = await import('../lib/register-pack-fonts.ts');
  const { standInNotices } = await import('./export-stand-in-notice.ts');
  const dom = new JSDOM(`<!doctype html><body><div id="root">
    <p style="font-family: Arial, sans-serif">Harbour</p>
    <p style="font-family: 'Arial'">Shire</p>
    <p style="font-family: Northwind">Water</p>
    <p style="font-family: Georgia">Northwind</p>
    <p style="font-family: Helvetica"> </p>
  </div></body>`);
  const g = globalThis as Record<string, unknown>;
  const saved = g.getComputedStyle;
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
  // jsdom lays nothing out: every element reads as shown.
  t.mock.method(dom.window.HTMLElement.prototype, 'getClientRects', () => [{}]);
  registerPackFonts([{
    id: 'demo/font/harbour-sans', type: 'font',
    formats: [{ format: 'ttf', url: '/catalog/fonts/harbour.ttf', checksum: 'sha256-fixture' }],
    meta: { family: 'Harbour Sans', weight: '100 900', style: 'normal', standsInFor: ['Arial', 'Helvetica'] },
  }, {
    id: 'demo/font/northwind', type: 'font',
    formats: [{ format: 'ttf', url: '/catalog/fonts/northwind.ttf', checksum: 'sha256-fixture' }],
    meta: { family: 'Northwind', weight: '400', style: 'normal' },
  }]);
  try {
    assert.deepEqual(standInNotices(dom.window.document.getElementById('root')!), ['Arial is drawn with Harbour Sans, the stand-in this design system gives.']);
    registerPackFonts([]);
    assert.deepEqual(standInNotices(dom.window.document.getElementById('root')!), [], 'a page with no stand-ins reads no styles');
  } finally { registerPackFonts([]); g.getComputedStyle = saved; dom.window.close(); }
});
