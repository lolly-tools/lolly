// SPDX-License-Identifier: MPL-2.0
/**
 * A colourway's mark and face (plan 381): `logo-surface` lists that hold `{asset.logo.*}`
 * references read in the piece's selection, `scope.modes`, a `never` list of grounds, the
 * canvas painting a colourway's font slots in both shells, and the document API taking a
 * family a font token declares. Every fixture is an invented organisation.
 *
 * Run with: node --import ./tests/css-stub.mjs --test tests/colourway-marks.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

import {
  brandRulesOfTokenDocument, buildSurfaceVariantTable, designModeOf, documentLogoIds, groundUnderDesignLayer,
  pickSurfaceVariant, planSurfaceVariants, surfaceColourResolver, surfaceUnderDesignLayer,
} from '../engine/src/surface-variant.ts';
import { checkDesignHouseRules } from '../engine/src/design-house-rules.ts';
import { CANVAS_FONT_SLOTS, canvasFontStack, canvasFontVars, colourwayFontSlots, declaredFontFamilies } from '../engine/src/canvas-fonts.ts';
import { validateDocument } from '../engine/src/document-api.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';
import { applyBrandVars as webApplyBrandVars, brandFontStack, FONT_SLOTS } from '../shells/web/src/brand-vars.ts';
import { applyBrandVars as cliApplyBrandVars, createCliBridge } from '../shells/cli/src/bridge.ts';
import type { HostV1, TokenResolveOptions } from '../engine/src/bridge/host-v1.ts';

type Rec = Record<string, unknown>;
const load = (path: string): Rec => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const harbour = (): Rec => load('./fixtures/tokens/harbour-colourways.json');
const DEMO = (): Rec => load('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json');
const at = (colourway: string, look = 'light'): TokenResolveOptions => ({ selection: { Look: look, Colourway: colourway } });
const CORAL = '#e8735a';
const NAVY = '#29475b';

function tableFor(doc: Rec, opts: TokenResolveOptions) {
  return buildSurfaceVariantTable({ tokens: createTokenSet(doc, opts), rules: brandRulesOfTokenDocument(doc), knownLogos: documentLogoIds(doc), mode: designModeOf(doc, opts) });
}

test('logo-surface lists hold {asset.logo.*} references, read in the piece\'s colourway', () => {
  const doc = harbour();
  assert.deepEqual(tableFor(doc, at('harbour')).logos.rule?.light, ['lolly/logo/primary']);
  assert.deepEqual(tableFor(doc, at('coral')).logos.rule?.light, ['lolly/logo/mono']);
  // One mark, authored once, in two colourways: two marks.
  const auto = 'lolly/logo/primary?theme=auto';
  assert.equal(pickSurfaceVariant(auto, 'light', tableFor(doc, at('harbour'))), 'lolly/logo/primary');
  assert.equal(pickSurfaceVariant(auto, 'light', tableFor(doc, at('coral'))), 'lolly/logo/mono');
  assert.equal(pickSurfaceVariant(auto, 'dark', tableFor(doc, at('harbour')), NAVY), 'lolly/logo/reverse');
  assert.equal(pickSurfaceVariant(auto, 'dark', tableFor(doc, at('coral')), NAVY), 'lolly/logo/mono-reverse');
  assert.deepEqual(documentLogoIds(doc).sort(), ['lolly/logo/mono', 'lolly/logo/mono-reverse', 'lolly/logo/primary', 'lolly/logo/reverse']);
  // An entry that resolves to nothing is left out, and a literal id stays as written.
  const rules = brandRulesOfTokenDocument(doc);
  (rules[0]!.parameters as Rec).light = ['{asset.logo.missing}', 'lolly/logo/primary'];
  const table = buildSurfaceVariantTable({ tokens: createTokenSet(doc, at('coral')), rules });
  assert.deepEqual(table.logos.rule?.light, ['lolly/logo/primary']);
});

test('a never list moves a mark off a ground of its own colour to the next one allowed', () => {
  const doc = harbour();
  for (const colourway of ['harbour', 'coral']) {
    const table = tableFor(doc, at(colourway));
    assert.equal(pickSurfaceVariant('lolly/logo/primary?theme=auto', 'dark', table, CORAL), 'lolly/logo/mono', colourway);
    assert.deepEqual(table.logos.rule?.never?.map((n) => n.on), [[CORAL]]);
  }
  // On a canvas: the ground's colour comes from the layer beneath, in this colourway's tokens.
  const rows = [
    { id: 'page', kind: 'frame', x: 0, y: 0, w: 400, h: 300, bg: '{color.brand.coral}' },
    { id: 'logo', kind: 'image', frame: 'page', image: 'lolly/logo/primary?theme=auto', x: 20, y: 20, w: 200, h: 60 },
  ];
  const set = createTokenSet(doc, at('coral'));
  assert.deepEqual(groundUnderDesignLayer(rows, 1, {}, surfaceColourResolver(set)), { surface: 'dark', colour: CORAL });
  assert.equal(surfaceUnderDesignLayer(rows, 1, {}, surfaceColourResolver(set)), 'dark');
  assert.deepEqual(planSurfaceVariants(rows, {}, tableFor(doc, at('coral')), surfaceColourResolver(set)).map((p) => [p.surface, p.id]), [['dark', 'lolly/logo/mono']]);
  const navyRows = [{ ...rows[0], bg: '{color.brand.navy}' }, rows[1]!];
  assert.deepEqual(planSurfaceVariants(navyRows, {}, tableFor(doc, at('coral')), surfaceColourResolver(set)).map((p) => [p.surface, p.id]), [['dark', 'lolly/logo/mono-reverse']]);
  // A table with no never list, and a pick with no ground, choose as before.
  const plain = buildSurfaceVariantTable({ tokens: set, rules: [{ ...brandRulesOfTokenDocument(doc)[0]!, parameters: { light: ['lolly/logo/primary'], dark: ['lolly/logo/reverse'] } }] });
  assert.equal(plain.logos.rule?.never, undefined);
  assert.equal(pickSurfaceVariant('lolly/logo/primary?theme=auto', 'dark', plain), 'lolly/logo/reverse');
});

test('scope.modes is honoured: a rule for other looks is passed over', () => {
  const doc = harbour();
  const rules = brandRulesOfTokenDocument(doc);
  const darkOnly = { ...rules[0]!, id: 'dark-only', scope: { tools: ['design'], modes: ['dark'] }, parameters: { light: ['lolly/logo/reverse'], dark: ['lolly/logo/reverse'] } };
  const both = (opts: TokenResolveOptions) => buildSurfaceVariantTable({ tokens: createTokenSet(doc, opts), rules: [darkOnly, rules[0]!], mode: designModeOf(doc, opts) });
  assert.equal(both(at('harbour', 'dark')).logos.rule?.ruleId, 'dark-only');
  assert.equal(both(at('harbour', 'light')).logos.rule?.ruleId, 'marks-on-grounds');
  assert.deepEqual(designModeOf(doc, at('coral', 'dark')), ['dark', 'Dark']);
  // An unknown look applies every rule, as before.
  assert.equal(buildSurfaceVariantTable({ tokens: createTokenSet(doc), rules: [darkOnly] }).logos.rule?.ruleId, 'dark-only');
});

test('the house rule check reads the colourway\'s marks and the never list', () => {
  const doc = harbour();
  const rules = brandRulesOfTokenDocument(doc);
  const boxes = (image: string, bg: string) => [
    { id: 'page', kind: 'frame', x: 0, y: 0, w: 400, h: 300, bg },
    { id: 'logo', kind: 'image', frame: 'page', image, x: 20, y: 20, w: 200, h: 60 },
  ];
  const check = (image: string, bg: string, colourway: string) => checkDesignHouseRules(boxes(image, bg), rules, doc, { selection: { Look: 'light', Colourway: colourway } }).findings;
  assert.deepEqual(check('lolly/logo/mono', '#f8f5f1', 'coral'), [], 'the coral mark is allowed on light in the coral colourway');
  assert.deepEqual(check('lolly/logo/primary', '#f8f5f1', 'harbour'), []);
  assert.deepEqual(check('lolly/logo/mono-reverse', NAVY, 'coral'), []);
  // The coral colourway's light list is its own mark, so the canonical mark on light is not one of them.
  assert.equal(check('lolly/logo/mono-reverse', '#f8f5f1', 'coral')[0]?.expected, 'lolly/logo/mono');
  // The reverse mark is listed for dark, and kept off a coral ground: the next mark is offered.
  const keptOff = check('lolly/logo/reverse', CORAL, 'harbour');
  assert.deepEqual(keptOff.map((f) => [f.value, f.expected]), [['lolly/logo/reverse', 'lolly/logo/mono']]);
  assert.deepEqual(check('lolly/logo/reverse', NAVY, 'harbour'), [], 'on navy the reverse mark is allowed');
});

test('a colourway that sets a face paints it on the canvas in both shells; other systems paint no font', async () => {
  const doc = harbour();
  assert.deepEqual(colourwayFontSlots(doc), ['display']);
  assert.deepEqual(colourwayFontSlots(DEMO()), [], 'Lolly Demo\'s colourways set no face, so its canvases keep their bytes');
  const vars = async (colourway: string) => canvasFontVars(doc, (ref) => createTokenSet(doc, at(colourway)).resolve(ref));
  assert.deepEqual(await vars('harbour'), [['--font-display', "'Harbour Display', var(--font-brand)"]]);
  assert.deepEqual(await vars('coral'), [['--font-display', "'Coral Display', var(--font-brand)"]]);

  const window = new JSDOM('<!doctype html><html><body></body></html>').window;
  for (const [colourway, face] of [['harbour', 'Harbour Display'], ['coral', 'Coral Display']] as const) {
    const host = await createCliBridge({ dom: window as never, profile: {}, tokensDocument: doc, tokenSelection: { Look: 'light', Colourway: colourway } } as never) as HostV1;
    const cli = window.document.createElement('div');
    await cliApplyBrandVars(cli as unknown as HTMLElement, host);
    assert.equal(cli.style.getPropertyValue('--font-display'), `'${face}', var(--font-brand)`, `CLI ${colourway}`);
    const web = window.document.createElement('div');
    await webApplyBrandVars(web as unknown as HTMLElement, { tokens: host.tokens as never });
    assert.equal(web.style.getPropertyValue('--font-display'), `'${face}', var(--font-brand)`, `web ${colourway}`);
    assert.equal(web.style.getPropertyValue('--font-brand'), '', 'a slot no colourway sets is inherited from the page');
  }
  const demoHost = await createCliBridge({ dom: window as never, profile: {}, tokensDocument: DEMO() } as never) as HostV1;
  const plain = window.document.createElement('div');
  await cliApplyBrandVars(plain as unknown as HTMLElement, demoHost);
  await webApplyBrandVars(plain as unknown as HTMLElement, { tokens: demoHost.tokens as never });
  assert.equal([...Array(plain.style.length).keys()].map((i) => plain.style.item(i)).filter((name) => name.startsWith('--font-')).length, 0);
});

test('the engine\'s canvas font table and stack are the web chrome\'s own', () => {
  assert.deepEqual(CANVAS_FONT_SLOTS.map((row) => [...row]), FONT_SLOTS.map((row) => [...row]));
  for (const value of ['Harbour Sans', ['Harbour Sans', 'SUSE'], "'Quoted Face'", '{font.brand}', ['bad;name', 'Ok Face'], 42, null]) {
    for (const [, , tail] of FONT_SLOTS) assert.equal(canvasFontStack(value, tail), brandFontStack(value, tail), JSON.stringify(value));
  }
});

test('the document API takes a family a font token declares, in any colourway', () => {
  const doc = harbour();
  const families = declaredFontFamilies(doc);
  assert.ok(families.includes('Coral Display') && families.includes('Harbour Display'), families.join(', '));
  assert.equal(families.includes('sans-serif'), true, 'a generic name in a stack is a family the stack declares');
  const manifest = { id: 'design', name: 'Design', version: '1.0.0', inputs: [{ id: 'font', type: 'select', brandFonts: true, options: [{ value: 'sans', label: 'Sans' }, { value: 'display', label: 'Display' }] }] };
  const check = (font: string, fontFamilies: readonly string[]) => validateDocument({ kind: 'inputs', manifest: manifest as never, value: { font } }, { fontFamilies });
  assert.equal(check('Coral Display', families).ok, true);
  assert.equal(check('Coral Display', []).ok, false, 'without the declared families the value is refused, as before');
  assert.equal(check('Unheard Of', families).ok, false);
  assert.deepEqual(declaredFontFamilies((({ ...doc, $extensions: { [TOKEN_EXT]: {} } }))).includes('Coral Display'), true);
});
