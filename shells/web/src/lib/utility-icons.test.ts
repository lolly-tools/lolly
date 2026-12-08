// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { utilityToolIcon, utilityViewIcon } from './utility-icons.ts';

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

test('every utility tool renders a two-colour branded SVG while leaving non-mapped tools untouched', () => {
  for (const id of UTILITY_TOOL_IDS) {
    const svg = utilityToolIcon(id, '<svg viewBox="0 0 24 24"></svg>')!;
    assert.ok(svg, `${id} returns SVG markup`);
    assert.match(svg, /class="util-icon"/, `${id} carries .util-icon`);
    assert.match(svg, /<g class="util-icon-base">.+<\/g>/, `${id} has primary base paths`);
    assert.match(svg, /<g class="util-icon-accent">.+<\/g>/, `${id} has secondary accent paths`);
  }
  const passthrough = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/></svg>';
  assert.equal(utilityToolIcon('custom-sideloaded-utility', passthrough), passthrough);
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
});
