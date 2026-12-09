// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  applyUtilityDualTonePair,
  copyUtilityDualToneVars,
  deriveUtilityDualTonePairings,
  twoToneSvgPlaceholder,
  utilityToolIcon,
  utilityViewIcon,
} from './utility-icons.ts';

const VIEW_IDS = [
  'music',
  'compare',
  'convert',
  'prepare',
  'verify',
  'pdf-extract',
  'extract',
  'rebrand',
  'color-lab',
  'spreadsheet',
  'script-audio',
] as const;

const UTILITY_TOOL_IDS = [
  'annotate',
  'claim',
  'clean',
  'color-palette',
  'compress-pdf',
  'contrast-check',
  'convert-image',
  'countdown-timer',
  'font-convert',
  'jump',
  'pages',
  'prompt-card',
  'rebrand-deck',
  'redact',
  'rondocode',
  'sandbox',
  'scan-code',
  'screencap',
  'sign',
  'strip-data',
  'text-helper',
  'trim',
  'url-shot',
  'voice-recorder',
  'write',
] as const;

test('every utility view renders a two-colour primary and secondary SVG', () => {
  for (const id of VIEW_IDS) {
    const svg = utilityViewIcon(id, 'document', { size: 24 });
    assert.match(svg, /class="util-icon"/, `${id} carries .util-icon`);
    assert.match(svg, /<g class="util-icon-base">.+<\/g>/, `${id} has primary base paths`);
    assert.match(svg, /<g class="util-icon-accent">.+<\/g>/, `${id} has secondary accent paths`);
    assert.match(svg, /width="24" height="24"/, `${id} honours requested size`);
  }
  const fallback = utilityViewIcon('unknown-view', 'hammer');
  assert.doesNotMatch(fallback, /class="util-icon"/, 'unmapped view falls back to standard icon registry');
});

const MOCK_SVG = '<svg width="24" height="24"><circle cx="12" cy="12" r="6"/></svg>';

test('every utility tool renders a two-colour branded SVG while leaving non-mapped tools untouched', () => {
  for (const id of UTILITY_TOOL_IDS) {
    const svg = utilityToolIcon(id, MOCK_SVG)!;
    assert.ok(svg, `${id} returns SVG markup`);
    assert.match(svg, /class="util-icon"/, `${id} carries .util-icon`);
    assert.match(svg, /<g class="util-icon-base">.+<\/g>/, `${id} has primary base paths`);
    assert.match(svg, /<g class="util-icon-accent">.+<\/g>/, `${id} has secondary accent paths`);
  }
  assert.equal(utilityToolIcon('custom-sideloaded-utility', MOCK_SVG), MOCK_SVG);
  assert.equal(utilityToolIcon('custom-sideloaded-utility', undefined), undefined);
});

test('sandbox icon widens horizontal clearance between the opening bracket and slash', () => {
  const svg = utilityToolIcon('sandbox', undefined)!;
  const openBracket = /<path d="M([\d.]+)\s+7\s+([\d.]+)\s+12l5\s+5"\/>/.exec(svg);
  const slash = /<path d="M([\d.]+)\s+5\.5\s+([\d.]+)\s+18\.5"\/>/.exec(svg);
  assert.ok(openBracket && slash, 'sandbox carries < and / paths');
  const openTipX = Number(openBracket[1]);
  const slashBottomX = Number(slash[2]);
  assert.ok(
    slashBottomX - openTipX >= 2.5,
    `expected >= 2.5 units between < tip (${openTipX}) and / base (${slashBottomX}), got ${slashBottomX - openTipX}`,
  );
});

test('gallery.css removes utility card rest background and shadow in Grid while showing them when selected', () => {
  const galleryCss = readFileSync(new URL('../styles/parts/gallery.css', import.meta.url), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  assert.match(
    galleryCss,
    /:is\(\.tool-masonry:not\(\[data-browse-layout\]\),\s*\.launcher-folder-grid\)\s+\.gtile--utility\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/,
  );
  assert.match(
    galleryCss,
    /:is\(\.tool-masonry:not\(\[data-browse-layout\]\),\s*\.launcher-folder-grid\)\s+\.gtile--utility:is\(\.is-selected,\s*\[aria-selected="true"\]\)\s*\{[^}]*background:\s*var\(--ui-color-selection-surface\);[^}]*box-shadow:/,
  );
  assert.match(galleryCss, /--util-icon-base:\s*var\(--ui-color-text-default\)/);
  assert.match(galleryCss, /--util-icon-accent:\s*oklch\(from var\(--ui-color-action-primary\)/);
  assert.match(
    galleryCss,
    /\.gtile--utility:is\(\.is-selected,\s*\[aria-selected="true"\]\)\s+\.tool-card-icon:not\(\.tool-card-icon--fallback\)\s*\{[^}]*background:\s*var\(--util-sel-bg-light/,
  );
  assert.match(
    galleryCss,
    /:is\(\[data-theme="dark"\],\s*\[data-theme="brand"\]\)\s+\.gtile--utility:is\(\.is-selected,\s*\[aria-selected="true"\]\)\s+\.tool-card-icon:not\(\.tool-card-icon--fallback\)\s*\{[^}]*background:\s*var\(--util-sel-bg-dark/,
  );
});

test('deriveUtilityDualTonePairings builds distinct ordered dual-tone lightness pairs from design-system tokens', () => {
  const swatches = [
    { path: 'color.spectrum.green-apple', value: '#50c369' },
    { path: 'color.spectrum.reef', value: '#25c2c2' },
    { path: 'color.spectrum.honey', value: '#fac044' },
    { path: 'color.spectrum.donut', value: '#f39dbd' },
    { path: 'color.brand.pandanus', value: '#ace1ad' }, // adjacent green tint step -> deduplicated
    { path: 'color.brand.jacaranda', value: '#7476e0' },
    { path: 'color.brand.lagoon', value: '#1a85c4' },
  ];
  const pairs = deriveUtilityDualTonePairings(swatches);
  assert.equal(pairs.length, 6, 'spectrum hues lead in order, tint duplicate dropped, extra brand hues appended');
  const uniqueLightAccents = new Set(pairs.map((p) => p.accentLight));
  assert.equal(uniqueLightAccents.size, pairs.length, 'every ordered pairing has a distinct accent');
  for (const p of pairs) {
    assert.notEqual(p.baseLight, p.accentLight, 'light mode uses two distinct lightness values');
    assert.notEqual(p.baseDark, p.accentDark, 'dark mode uses two distinct lightness values');
    assert.notEqual(p.selBgLight, p.selBaseLight, 'selected light mode inverts dark plate vs light foreground');
    assert.notEqual(p.selBgDark, p.selBaseDark, 'selected dark mode inverts light plate vs dark foreground');
  }
});

test('deriveUtilityDualTonePairings stays strictly neutral on an ink-and-paper starter palette', () => {
  const neutralSwatches = [
    { path: 'color.ramp.neutral.1', value: '#1d1d1d' },
    { path: 'color.ramp.neutral.5', value: '#999999' },
    { path: 'color.ramp.neutral.9', value: '#ffffff' },
  ];
  const pairs = deriveUtilityDualTonePairings(neutralSwatches);
  assert.ok(pairs.length >= 3);
  for (const p of pairs) {
    // Every achromatic hex has R == G == B.
    assert.match(p.accentLight, /^#([0-9a-f]{2})\1\1$/);
    assert.match(p.baseLight, /^#([0-9a-f]{2})\1\1$/);
    assert.notEqual(p.baseLight, p.accentLight);
  }
});

test('applyUtilityDualTonePair and copyUtilityDualToneVars propagate custom properties cleanly', () => {
  const [pair] = deriveUtilityDualTonePairings([{ path: 'color.spectrum.reef', value: '#25c2c2' }]);
  assert.ok(pair);
  const storeA = new Map<string, string>();
  const storeB = new Map<string, string>();
  const tile = {
    style: {
      setProperty: (k: string, v: string) => storeA.set(k, v),
      getPropertyValue: (k: string) => storeA.get(k) ?? '',
    },
  } as unknown as HTMLElement;
  const cell = {
    style: {
      setProperty: (k: string, v: string) => storeB.set(k, v),
      getPropertyValue: (k: string) => storeB.get(k) ?? '',
    },
  } as unknown as HTMLElement;
  applyUtilityDualTonePair(tile, pair);
  copyUtilityDualToneVars(tile, cell);
  assert.equal(storeB.get('--util-pair-accent-light'), pair.accentLight);
  assert.equal(storeB.get('--util-plate-bg-light'), pair.plateLight);
  assert.equal(storeB.get('--util-sel-bg-light'), pair.selBgLight);
  assert.equal(storeB.get('--util-sel-bg-dark'), pair.selBgDark);
});

test('twoToneSvgPlaceholder splits single-colour tool SVGs into primary and secondary groups', () => {
  const multiShape = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18"/><circle cx="12" cy="12" r="4"/></svg>';
  const upgraded = twoToneSvgPlaceholder(multiShape)!;
  assert.match(upgraded, /class="util-icon"/);
  assert.match(upgraded, /<g class="util-icon-base"><rect[^/]*\/><\/g>/);
  assert.match(upgraded, /<g class="util-icon-accent"><circle[^/]*\/><\/g>/);

  const multiSubpath = '<svg class="lucide" viewBox="0 0 24 24"><path d="M3 3h8v8H3z M13 13h8v8h-8z"/></svg>';
  const splitPath = twoToneSvgPlaceholder(multiSubpath)!;
  assert.match(splitPath, /class="lucide util-icon"/);
  assert.match(splitPath, /<g class="util-icon-base"><path d="M3 3h8v8H3z"\/><\/g>/);
  assert.match(splitPath, /<g class="util-icon-accent"><path d="M13 13h8v8h-8z"\/><\/g>/);

  const alreadyUtil = utilityToolIcon('sandbox', undefined)!;
  assert.equal(twoToneSvgPlaceholder(alreadyUtil), alreadyUtil);
});
