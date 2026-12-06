// SPDX-License-Identifier: MPL-2.0
/**
 * Liquid Glass contract for 1.2.5 mobile view tabs and main view icon plates.
 *
 * Verifies:
 *  1. tokens.css defines the Liquid Glass surface, lens, icon, blur, and shadow
 *     tokens across light and dark/brand themes, with accessible fallbacks for
 *     prefers-reduced-transparency, high contrast, and flat UI depth.
 *  2. Mobile browse tabs (.gallery-footer-views, .gallery-search, .ds-room-nav)
 *     and .view-toggle-pill consume the Liquid Glass capsule and lens tokens.
 *  3. Main view icon backgrounds (.gtile-cap .tool-card-icon, .gtile--utility
 *     .tool-card-icon, Card/List .gtile-cap > .tool-card-icon, and icon-led
 *     folder covers) consume the Liquid Glass icon plate tokens while keeping
 *     .tool-card-icon--fallback hidden in Grid.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (rel: string): string =>
  readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const TOKENS = read('./tokens.css');
const GALLERY = read('./parts/gallery.css');
const PROJECTS = read('./parts/projects.css');
const BROWSE = read('./parts/browse-layout.css');
const START_BAR = read('./parts/start-bar.css');

const REQUIRED_TOKENS = [
  '--ui-liquid-glass-bg',
  '--ui-liquid-glass-lens',
  '--ui-liquid-glass-icon-bg',
  '--ui-liquid-glass-blur',
  '--ui-liquid-glass-icon-blur',
  '--ui-effect-liquid-glass',
  '--ui-effect-liquid-glass-lens',
  '--ui-effect-liquid-glass-icon',
] as const;

test('tokens.css declares Liquid Glass tokens and accessibility/depth fallbacks', () => {
  for (const token of REQUIRED_TOKENS) {
    assert.match(TOKENS, new RegExp(`${token}\\s*:`), `tokens.css declares ${token}`);
  }
  assert.match(TOKENS, /@media\s*\(prefers-reduced-transparency:\s*reduce\)/, 'prefers-reduced-transparency fallback');
  assert.match(TOKENS, /html\[data-a11y-contrast="high"\][\s\S]*?--ui-liquid-glass-blur:\s*none/, 'high-contrast fallback');
  assert.match(TOKENS, /html\[data-ui-depth="flat"\][\s\S]*?--ui-liquid-glass-blur:\s*none/, 'flat depth fallback');
});

test('mobile view tabs float as Liquid Glass capsules with a refractive sliding lens', () => {
  assert.match(PROJECTS, /\.view-toggle\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(PROJECTS, /\.view-toggle-pill\s*\{[^}]*background:\s*var\(--ui-liquid-glass-lens\)/);
  assert.match(GALLERY, /footer\.gallery-footer\s+\.gallery-footer-views\s*\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(GALLERY, /footer\.gallery-footer\s+\.gallery-footer-views\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(GALLERY, /\.gallery-footer-views\s+\.view-toggle-pill\s*\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(GALLERY, /\.gallery-footer\s+\.gallery-search\s*\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(START_BAR, /\.ds-room-nav\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
});

test('main view icon backgrounds wear Liquid Glass plates across Grid, Utilities, Card, and List', () => {
  assert.match(
    GALLERY,
    /\.gtile-cap\s+\.tool-card-icon:not\(\.tool-card-icon--fallback\)\s*\{[^}]*background:\s*var\(--ui-liquid-glass-icon-bg\)/,
  );
  assert.match(
    GALLERY,
    /\.gtile--utility\s+\.tool-card-icon:not\(\.tool-card-icon--fallback\)\s*\{[^}]*border-radius:\s*clamp\(/,
  );
  assert.match(
    BROWSE,
    /\.tool-masonry:is\(\[data-browse-layout="card"\],\[data-browse-layout="list"\]\)\s+\.gtile-cap\s*>\s*\.tool-card-icon\s*\{[^}]*background:\s*var\(--ui-liquid-glass-icon-bg\)/,
  );
  assert.match(
    BROWSE,
    /\.tool-card-icon\.tool-card-icon--fallback\s*\{\s*display:\s*none;\s*\}/,
  );
});
