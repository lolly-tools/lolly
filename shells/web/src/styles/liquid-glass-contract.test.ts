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
const BUTTONS = read('./parts/buttons.css');
const OVERRIDES = read('./parts/overrides.css');
const COMPONENTS = read('./parts/components.css');
const TOPBAR = read('./parts/topbar.css');
const UTILITIES = read('./parts/utilities.css');
const GALLERY = read('./parts/gallery.css');
const PROJECTS = read('./parts/projects.css');
const BROWSE = read('./parts/browse-layout.css');
const START_BAR = read('./parts/start-bar.css');
const APPLE_GLASS = read('./parts/apple-liquid-glass.css');
const WORKSPACE_PILL = readFileSync(new URL('../components/workspace-pill.ts', import.meta.url), 'utf8');

const REQUIRED_TOKENS = [
  '--ui-liquid-glass-bg',
  '--ui-liquid-glass-panel-bg',
  '--ui-liquid-glass-lens',
  '--ui-liquid-glass-icon-bg',
  '--ui-liquid-glass-blur',
  '--ui-liquid-glass-panel-blur',
  '--ui-liquid-glass-icon-blur',
  '--ui-effect-liquid-glass',
  '--ui-effect-liquid-glass-bar',
  '--ui-effect-liquid-glass-panel',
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
  assert.match(TOKENS, /html\[data-liquid-glass="off"\][\s\S]*?--ui-liquid-glass-bg:\s*hsl\(var\(--card\)\)/, 'solid Lolly surface fallback when Liquid Glass is Off');
  assert.match(TOKENS, /html\[data-liquid-glass="off"\][\s\S]*?--ui-liquid-glass-blur:\s*none/, 'no backdrop blur when Liquid Glass is Off');
});

test('Liquid Glass Off decouples Mac titlebar clearance from glass styling and disables adaptive glass washes', () => {
  assert.doesNotMatch(APPLE_GLASS, /data-native-titlebar/, 'Mac titlebar attribute never turns Apple Liquid Glass styling back on');
  assert.doesNotMatch(OVERRIDES, /data-native-titlebar/, 'overrides.css never gates glass on Mac titlebar attribute');
  assert.match(APPLE_GLASS, /html:not\(\[data-liquid-glass="off"\]\):is\(\[data-apple-glass="1"\],\s*\[data-native-view-tabs\]\)/);
  assert.match(PROJECTS, /html\[data-liquid-glass="off"\]\s*\{[^}]*--view-tab-adaptive:\s*initial;/);
  assert.match(PROJECTS, /html\[data-liquid-glass="off"\]\s*\{[^}]*--view-pill-tint-blend:\s*normal;/);
  assert.match(PROJECTS, /html:not\(\[data-liquid-glass="off"\]\)\s+\[data-adaptive-glass\]/);
  assert.match(GALLERY, /html\[data-liquid-glass="off"\]\s+\.gallery-footer::before\s*\{\s*display:\s*none;\s*\}/);
});

test('mobile view tabs float as Liquid Glass capsules with a refractive sliding lens', () => {
  assert.match(PROJECTS, /\.view-toggle\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(PROJECTS, /\.view-toggle-pill\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none/);
  assert.match(PROJECTS, /\.view-toggle-pill::before\s*\{[^}]*background:\s*var\(--view-pill-tint-bg\);[^}]*mix-blend-mode:\s*var\(--view-pill-tint-blend\)/);
  assert.match(PROJECTS, /\.view-toggle-pill::after\s*\{[^}]*background:\s*var\(--view-pill-specular\);[^}]*box-shadow:\s*var\(--ui-effect-liquid-glass-lens/);
  assert.match(PROJECTS, /:root\s*\{[^}]*--view-pill-tint-blend:\s*multiply;/);
  assert.match(PROJECTS, /html\[data-ui-depth="flat"\]\s*\{[^}]*--view-pill-tint-blend:\s*normal;/);
  assert.match(PROJECTS, /html\[data-a11y-contrast="high"\]\s*\{[^}]*--view-pill-tint-blend:\s*normal;/);
  assert.doesNotMatch(PROJECTS, /@media\s+not\s*\(prefers-reduced-transparency:\s*reduce\)/);
  assert.match(PROJECTS, /:root\s*\{[^}]*--view-tab-adaptive:\s*1;/);
  assert.match(PROJECTS, /@media\s*\(prefers-reduced-transparency:\s*reduce\)\s*\{\s*:root\s*\{[^}]*--view-tab-adaptive:\s*initial;/);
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

test('top-right action cluster, back pill, and workspace pill wear specular Liquid Glass capsules and circles', () => {
  assert.match(BUTTONS, /\.btn--glass,[\s\S]*?\.profile-fab,[\s\S]*?\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(BUTTONS, /\.btn--glass,[\s\S]*?\{[^}]*box-shadow:\s*var\(--ui-effect-liquid-glass\)/);
  assert.match(OVERRIDES, /\.filter-fab,[\s\S]*?\.profile-link\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(OVERRIDES, /\.filter-fab,[\s\S]*?\.profile-link\s*\{[^}]*box-shadow:\s*var\(--ui-effect-liquid-glass\)/);
  assert.match(OVERRIDES, /:is\([\s\S]*?\.profile-link[\s\S]*?\):is\(:hover,\s*:focus-visible,\s*\[aria-expanded="true"\]\)\s*\{[^}]*background:\s*var\(--ui-liquid-glass-lens\)/);
  assert.doesNotMatch(OVERRIDES, /inset\s+0\s+-\.1em\s+1em/, 'overrides.css no longer clobbers Liquid Glass with legacy flat bottom-glow');
  assert.doesNotMatch(COMPONENTS, /\.tools-home\s*\{[^}]*inset\s+0\s+-\.1em\s+1em/, 'components.css .tools-home uses Liquid Glass');
  assert.match(COMPONENTS, /\.tools-home\s*\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(COMPONENTS, /\.profile-link\s*\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(GALLERY, /\.filter-fab\s*\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(UTILITIES, /\.history-fab\s*\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(TOPBAR, /\.search-fab,[\s\S]*?\.profile-fab[\s\S]*?\{[^}]*border-radius:\s*var\(--ui-radius-pill\)/);
  assert.match(WORKSPACE_PILL, /\.workspace-pill\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(WORKSPACE_PILL, /\.workspace-pill\[data-idle="1"\]\s+\.workspace-pill-btn\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(WORKSPACE_PILL, /\.workspace-pill-btn:hover[\s\S]*?\{[^}]*background:\s*var\(--ui-liquid-glass-lens\)/);
});

test('Apple Liquid Glass stylesheet covers Design tool chrome and shared UI primitives without touching sacred render stages', () => {
  assert.match(APPLE_GLASS, /\.design-topbar\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(APPLE_GLASS, /\.fc-toolbar::before\s*\{[^}]*backdrop-filter:\s*var\(--ui-liquid-glass-blur\)/);
  assert.match(APPLE_GLASS, /\.design-compact-actions\s*\{[^}]*background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(APPLE_GLASS, /\.fc-ctxbar[\s\S]*?background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.match(APPLE_GLASS, /\.fc-popover[\s\S]*?background:\s*var\(--ui-liquid-glass-panel-bg\)/);
  assert.match(APPLE_GLASS, /\.spotlight-panel[\s\S]*?background:\s*var\(--ui-liquid-glass-panel-bg\)/);
  assert.match(APPLE_GLASS, /\.gallery-bulkbar[\s\S]*?background:\s*var\(--ui-liquid-glass-bg\)/);
  assert.doesNotMatch(APPLE_GLASS, /\.tool-canvas|\[data-render-scope\]|\.fc-artboard/, 'never touches sacred tool render stages');
});
