// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxesToPenpotDoc, buildPenpotEntries, penpotTokensJson } from '../../../../engine/src/penpot-file.ts';
import { listLollyUiTokens, lollyUiOverride, lollyUiTokenDocument, removeLollyUiOverride, setLollyUiOverride, withLollyUiTokens } from './lolly-ui-tokens.ts';

test('the app document preserves its semantic references over the foundation scale', () => {
  const doc = lollyUiTokenDocument() as any;
  assert.equal(doc.lolly.ui.radius.control.$value, '{lolly.foundation.radius.sm}');
  assert.equal(doc.lolly.ui.radius.card.$value, '20px');
  assert.equal(doc.lolly.ui.elevation.floating.$value, '{lolly.foundation.elevation.3}');
  assert.equal(doc.lolly.ui.elevation.overlay.$value, '{lolly.foundation.elevation.5}');
  assert.equal(doc.lolly.ui.edge.default.$value, '{lolly.foundation.edge.default}');
  assert.equal(doc.lolly.ui.effect.bevel.$value, '{lolly.foundation.bevel.default}');
  assert.equal(doc.lolly.ui.effect['input-well'].$value, '{lolly.foundation.bevel.input-well}');
  assert.equal(doc.lolly.foundation.space['4'].$value, '8px');
});

test('the Start studio can show every UI role without adding any of them to a brand', () => {
  const tokens = listLollyUiTokens();
  // 62 to 75 on 2026-09-23 (plans/273): the panel primitive needed four size
  // roles (the icon scale and one control height), six type roles (the band,
  // section, field and help tiers plus their two weights) and three status
  // colours. The sizes and type tiers stay out of brand-vars.ts's UI_SLOTS, as
  // size.target and the rest of the type scale always have; the three colours
  // are in it, because every other colour role is.
  // 75 to 77 on 2026-09-24 (plan 275 close-out): effect.selection-ring and its hover
  // form, the 2px ring a chooser tile wears. Effects stay out of UI_SLOTS, as
  // effect.selected and effect.accent-ring do.
  // 77 to 78: numeric inputs share their inset shadow through effect.inset.
  // 78 to 80: docked rail and input sidebar shadows have their own elevation roles.
  // 80 to 81: export controls share the input-well effect.
  // 81 to 82: color.text.accent, the brand accent for words. Unlike the other
  // colour roles it stays out of UI_SLOTS: its value is the action primary
  // walked per theme until it reads (brand-vars.ts accentText), so a design
  // system sets it through its primary, and one inline value would be one
  // colour in every theme, the failure the role exists to remove.
  // 82 to 83 (plan 368, W3): color.selection.handle, the white of a selection handle on a
  // picture. It is in UI_SLOTS, as the other selection colours are.
  // Five motion roles cover pressing, stage moves, exits and the two springs.
  // 88 to 90: effect.card-well and effect.warn-well cover picker tool cards and preflight warning wells.
  assert.equal(tokens.length, 90);
  for (const role of ['press', 'stage']) assert.equal(tokens.find(t => t.path.join('.') === `motion.${role}`)?.type, 'duration');
  for (const role of ['exit', 'spring', 'spring-gentle']) assert.equal(tokens.find(t => t.path.join('.') === `motion.${role}`)?.type, 'cubicBezier');
  assert.equal(tokens.find(t => t.path.join('.') === 'color.selection.handle')?.type, 'color');
  assert.equal(tokens.find(t => t.path.join('.') === 'color.text.accent')?.type, 'color');
  for (const role of ['rail', 'sidebar']) assert.equal(tokens.find(t => t.path.join('.') === `elevation.${role}`)?.type, 'shadow');
  assert.equal(tokens.find(t => t.path.join('.') === 'effect.inset')?.type, 'shadow');
  assert.equal(tokens.find(t => t.path.join('.') === 'effect.input-well')?.type, 'shadow');
  assert.equal(tokens.find(t => t.path.join('.') === 'type.tracking-label')?.type, 'letterSpacing');
  assert.equal(tokens.find(t => t.path.join('.') === 'color.text.default')?.type, 'color');
  assert.equal(tokens.find(t => t.path.join('.') === 'color.selection.surface')?.type, 'color');
  for (const role of ['keyword', 'string', 'comment', 'number', 'function', 'type', 'operator']) assert.equal(tokens.find(token => token.path.join('.') === `color.syntax.${role}`)?.type, 'color');
  assert.equal(tokens.find(t => t.path.join('.') === 'elevation.overlay')?.type, 'shadow');
  const brand: Record<string, unknown> = { brand: { accent: { $type: 'color', $value: '#123456' } } };
  assert.equal(lollyUiOverride(brand, ['radius', 'control']), null);
  assert.equal('lolly' in brand, false);
});

test('saving and resetting one UI role changes only that owned leaf', () => {
  const brand: Record<string, unknown> = { brand: { accent: { $type: 'color', $value: '#123456' } } };
  setLollyUiOverride(brand, ['radius', 'control'], 'borderRadius', '12px');
  assert.equal((lollyUiOverride(brand, ['radius', 'control']) as any).$value, '12px');
  assert.equal((brand as any).lolly.ui.radius.control.$type, 'borderRadius');
  assert.equal(removeLollyUiOverride(brand, ['radius', 'control']), true);
  assert.equal(lollyUiOverride(brand, ['radius', 'control']), null);
  assert.equal('lolly' in brand, false);
});

test('a Tokens Studio brand keeps its own set and enables the Lolly app set in every theme', () => {
  const brand = {
    $metadata: { tokenSetOrder: ['brand'], activeSets: ['brand'] },
    $themes: [{ name: 'Light', selectedTokenSets: { brand: 'enabled' } }],
    brand: { color: { $type: 'color', primary: { $value: '#30ba78' } } },
  };
  const merged = withLollyUiTokens(brand) as any;
  assert.deepEqual(merged.$metadata.tokenSetOrder, ['brand', 'lolly']);
  assert.deepEqual(merged.$metadata.activeSets, ['brand', 'lolly']);
  assert.equal(merged.$themes[0].selectedTokenSets.lolly, 'enabled');
  assert.equal(merged.brand.color.primary.$value, '#30ba78');
  const penpot = penpotTokensJson(merged) as any;
  assert.ok(penpot.brand);
  assert.ok(penpot.lolly);
  assert.equal(penpot.lolly.ui.radius.control.$value, '{lolly.foundation.radius.sm}');
});

test('a plain DTCG brand remains a plain document with the reserved Lolly namespace added', () => {
  const merged = withLollyUiTokens({ brand: { accent: { $type: 'color', $value: '#123456' } } }) as any;
  assert.equal(merged.brand.accent.$value, '#123456');
  assert.equal(merged.lolly.ui.space.panel.$value, '{lolly.foundation.space.7}');
  assert.equal('$metadata' in merged, false);
});

test('an app-token override overlays the exported fallback tree without mutating the active design system', () => {
  const brand = {
    lolly: {
      ui: {
        radius: { control: { $type: 'borderRadius', $value: '12px', $description: 'Acme control radius' } },
        elevation: { overlay: { $type: 'shadow', $value: '{lolly.foundation.elevation.4}' } },
      },
    },
  };
  const merged = withLollyUiTokens(brand) as any;
  assert.equal(merged.lolly.ui.radius.control.$value, '12px');
  assert.equal(merged.lolly.ui.radius.control.$description, 'Acme control radius');
  assert.equal(merged.lolly.ui.elevation.overlay.$value, '{lolly.foundation.elevation.4}');
  // Stock leaves outside the custom subtree remain available to Penpot.
  assert.equal(merged.lolly.ui.radius.panel.$value, '1rem');
  assert.equal((brand as any).lolly.ui.radius.control.$value, '12px');
  assert.equal((brand as any).lolly.ui.radius.panel, undefined);
});

test('a real Penpot archive keeps Lolly semantic aliases and active UI overrides intact', () => {
  const tokens = withLollyUiTokens({
    $metadata: { tokenSetOrder: ['brand'], activeSets: ['brand'] },
    $themes: [{ name: 'Light', selectedTokenSets: { brand: 'enabled' } }],
    brand: { accent: { $type: 'color', $value: '#123456' } },
    lolly: { ui: { radius: { control: { $type: 'borderRadius', $value: '12px' } } } },
  });
  const doc = boxesToPenpotDoc([], { name: 'Lolly UI contract', canvas: { w: 640, h: 360 }, tokens });
  const build = buildPenpotEntries(doc, {
    uuid: (() => { let n = 0; return () => `00000000-0000-4000-8000-${(++n).toString().padStart(12, '0')}`; })(),
    now: () => '2026-09-04T12:00:00.000Z',
  });
  const entry = build.entries[`files/${build.fileId}/tokens.json`];
  if (typeof entry !== 'string') assert.fail('tokens.json must be a text archive entry');
  const exported = JSON.parse(entry) as any;
  assert.deepEqual(exported.$metadata.tokenSetOrder, ['brand', 'lolly']);
  assert.deepEqual(exported.$metadata.activeSets, ['brand', 'lolly']);
  assert.equal(exported.$themes[0].selectedTokenSets.lolly, 'enabled');
  assert.equal(exported.lolly.ui.radius.control.$value, '12px');
  assert.equal(exported.lolly.ui.radius.panel.$value, '1rem');
  assert.equal(exported.lolly.ui.elevation.floating.$value, '{lolly.foundation.elevation.3}');
  assert.equal(exported.lolly.foundation.space['4'].$value, '8px');
});

test('the accent for words is listed as derived, so the studio offers no editor of its own', () => {
  const accent = listLollyUiTokens().find(t => t.path.join('.') === 'color.text.accent');
  assert.equal(accent?.derived, true);
  assert.equal(listLollyUiTokens().filter(t => t.derived).length, 1, 'no other role is derived');
});
