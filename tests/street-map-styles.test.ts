// SPDX-License-Identifier: MPL-2.0
/**
 * Street Map (community/street-map) - cartographic styles, frames and print chrome.
 *
 * Verifies:
 *  - all 8 cartographic themes are wired across tool.json, hooks.js, lib/map.js, styles.css;
 *  - all 4 frame modes and optional print toggles are wired and backward-compatible;
 *  - palettes carry no hardcoded SUSE brand greens, keep route distinct from roads,
 *    and pass contrast checks (including token-derived blueprint and poster themes);
 *  - canonical input IDs, sectionIcons, denseSections, and new examples are valid;
 *  - no forbidden vernacular characters (em dash, section sign, hidden unicode).
 *
 * Run with: node --import ./tests/css-stub.mjs --test tests/street-map-styles.test.ts
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { JSDOM } from 'jsdom';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMUNITY = join(ROOT, 'community');
const TOOL_DIR = join(COMMUNITY, 'street-map');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');

const PACK_MOUNTED = existsSync(TOOL_DIR);
const SKIP = !PACK_MOUNTED && 'community/street-map not mounted';

const tool: any = SKIP ? null : await loadTool('street-map', fetchFile);
const TOOL_JSON = SKIP ? '' : readFileSync(join(TOOL_DIR, 'tool.json'), 'utf8');
const HOOKS_JS = SKIP ? '' : readFileSync(join(TOOL_DIR, 'hooks.js'), 'utf8');
const TEMPLATE = SKIP ? '' : readFileSync(join(TOOL_DIR, 'template.html'), 'utf8');
const MAP_JS = SKIP ? '' : readFileSync(join(TOOL_DIR, 'lib/map.js'), 'utf8');
const STYLES = SKIP ? '' : readFileSync(join(TOOL_DIR, 'styles.css'), 'utf8');

const EXPECTED_THEMES = [
  'light',
  'dark',
  'sanctuary',
  'blueprint',
  'transit',
  'poster',
  'nordic',
  'high-contrast',
];

const EXPECTED_FRAMES = ['bleed', 'matted', 'poster', 'medallion'];

const SUSE_COLORS = ['#30ba78', '#0c322c', '#90ebcd', '#24534c', '#73ba25'];

function relLum(hex: string): number {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  const body = m?.[1];
  if (!body) return 0;
  const rgb = [0, 2, 4].map(i => Number.parseInt(body.slice(i, i + 2), 16) / 255);
  const lin = rgb.map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

function contrast(a: string, b: string): number {
  const l1 = relLum(a);
  const l2 = relLum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function inputById(id: string): Record<string, unknown> {
  const found = (tool.manifest.inputs as Array<Record<string, unknown>>).find(i => i.id === id);
  assert.ok(found, `missing input "${id}" in tool.json`);
  return found;
}

/** The helpers and palettes lib/map.js hands to tests. */
function mapParts(): any {
  const window: Record<string, any> = {};
  vm.runInNewContext(MAP_JS, { window });
  return window.__smMap.parts;
}

async function mount(state: Record<string, unknown>, hostOverrides: Record<string, unknown> = {}) {
  return createRuntime(tool, baseHost(hostOverrides), state as Record<string, any>);
}

/** The settings the hook hands to lib/map.js. */
function cfgOf(rt: { getHydratedString(s: string): unknown }): Record<string, any> {
  return JSON.parse(decodeURIComponent(String(rt.getHydratedString('{{_cfg}}'))));
}

test('version 0.9.0 keeps the progressive disclosure hints', { skip: SKIP }, () => {
  assert.equal(tool.manifest.version, '0.9.0');
  const render = tool.manifest.render as {
    sectionIcons?: Record<string, string>;
    denseSections?: string[];
  };
  assert.ok(render.sectionIcons, 'render.sectionIcons must be set');
  assert.ok(render.denseSections && render.denseSections.length >= 2, 'render.denseSections must list fine-tune sections');

  const sections = new Set(
    (tool.manifest.inputs as Array<{ section?: string }>)
      .map(i => i.section)
      .filter((s): s is string => typeof s === 'string'),
  );
  for (const label of Object.keys(render.sectionIcons ?? {})) {
    assert.ok(sections.has(label), `sectionIcons key "${label}" does not match any input section`);
  }
  for (const label of render.denseSections ?? []) {
    assert.ok(sections.has(label), `denseSections entry "${label}" does not match any input section`);
  }
});

test('all 8 themes are declared, hydrated, styled, and free of SUSE greens', { skip: SKIP }, async () => {
  const themeInput = inputById('theme');
  const options = (themeInput.options as Array<{ value: string; label: string }>).map(o => o.value);
  assert.deepEqual(options, EXPECTED_THEMES);
  assert.equal(themeInput.default, 'light');

  const palettes = mapParts().PALETTES;
  assert.deepEqual(Object.keys(palettes), EXPECTED_THEMES);

  for (const theme of EXPECTED_THEMES) {
    const pal = palettes[theme];
    assert.ok(pal, `missing palette for ${theme}`);
    assert.ok(STYLES.includes(`.sm-root.sm-${theme}`), `missing CSS rule for .sm-${theme}`);
    assert.ok(pal.road && pal.bg && pal.water && pal.waterLine && pal.route && pal.ink && pal.muted && pal.rule && pal.mat && pal.band && pal.bandInk
      && pal.building && pal.green && pal.rail,
      `incomplete palette tokens for ${theme}`);
    assert.notEqual(pal.route, pal.road, `${theme} route must differ from road`);
    assert.ok(contrast(pal.ink, pal.bg) >= 4.5, `${theme} ink/bg contrast too low`);
    assert.ok(contrast(pal.ink, pal.mat) >= 4.5, `${theme} ink/mat contrast too low`);
    assert.ok(contrast(pal.bandInk, pal.band) >= 4.5, `${theme} bandInk/band contrast too low`);
    assert.ok(contrast(pal.road, pal.bg) >= 3.0, `${theme} road/bg contrast too low`);

    const rt = await mount({ theme });
    assert.equal(cfgOf(rt).theme, theme);
    assert.ok(rt.getHydrated().includes(`sm-${theme}`), `${theme} class missing from hydrated HTML`);
  }

  const allText = `${TOOL_JSON}\n${HOOKS_JS}\n${TEMPLATE}\n${MAP_JS}\n${STYLES}`.toLowerCase();
  for (const hex of SUSE_COLORS) {
    assert.equal(allText.includes(hex), false, `found hardcoded SUSE color ${hex}`);
  }
});

test('all 4 frames and backward-compatible defaults are wired', { skip: SKIP }, async () => {
  const frameInput = inputById('frame');
  const options = (frameInput.options as Array<{ value: string; label: string }>).map(o => o.value);
  assert.deepEqual(options, EXPECTED_FRAMES);
  assert.equal(frameInput.default, 'bleed');

  assert.equal(inputById('heading').default, '');
  assert.equal(inputById('subheading').default, '');
  assert.equal(inputById('showTitle').default, false);
  assert.equal(inputById('showCoordinates').default, false);
  assert.equal(inputById('showScale').default, false);
  assert.equal(inputById('showCompass').default, false);
  assert.equal(inputById('background').default, 'transparent');
  assert.equal(inputById('roadColor').default, '{color.semantic.primary}');
  assert.equal(inputById('waterColor').default, '{color.semantic.secondary}');

  for (const frame of EXPECTED_FRAMES) {
    const rt = await mount({ frame });
    assert.equal(cfgOf(rt).frame, frame);
    assert.ok(rt.getHydrated().includes(`sm-frame-${frame}`), `sm-frame-${frame} missing from HTML`);
  }

  // Unknown theme or frame falls back cleanly to legacy defaults.
  const fallbackRt = await mount({ theme: 'unknown-style', frame: 'oval' });
  assert.equal(cfgOf(fallbackRt).theme, 'light');
  assert.equal(cfgOf(fallbackRt).frame, 'bleed');
});

test('optional caption and chrome toggles hydrate safely including quotes', { skip: SKIP }, async () => {
  const rt = await mount({
    heading: "L'Ile de la Cite",
    subheading: '48.85 "Historic" Core',
    showTitle: true,
    showCoordinates: true,
    showScale: true,
    showCompass: true,
  });
  const cfg = cfgOf(rt);
  for (const id of ['showTitle', 'showCoordinates', 'showScale', 'showCompass']) assert.equal(cfg[id], true, id);
  assert.equal(cfg.heading, "L'Ile de la Cite");
  assert.equal(cfg.subheading, '48.85 "Historic" Core');
  const html = rt.getHydrated();
  // Script tag must not interpolate raw heading/subheading directly.
  const scriptStart = html.indexOf('<script>');
  assert.ok(scriptStart > 0);
  const scriptBody = html.slice(scriptStart);
  assert.equal(scriptBody.includes('L\'Ile de la Cite'), false, 'raw heading leaked into script block');
  assert.equal(scriptBody.includes('"Historic"'), false, 'raw subheading leaked into script block');
});

test('blueprint and poster derive contrast-checked palettes from brand tokens', { skip: SKIP }, async () => {
  const tokens: Record<string, string> = {
    '{color.semantic.primary}': '#3b4cca',
    '{color.semantic.secondary}': '#0088a9',
    '{color.semantic.surface}': '#faf9f5',
    '{color.semantic.text}': '#18181b',
  };
  const hostTokens = {
    tokens: {
      resolve: async (ref: string) => tokens[ref] ?? null,
    },
  };

  const bp = await mount({ theme: 'blueprint', background: '', roadColor: '', waterColor: '' }, hostTokens);
  const bpBrand = cfgOf(bp).brand;
  const bpBg = bpBrand.bg;
  const bpRoad = bpBrand.road;
  const bpInk = bpBrand.ink;
  const bpRoute = bpBrand.route;
  assert.match(bpBg, /^#[0-9a-f]{6}$/);
  assert.ok(contrast(bpRoad, bpBg) >= 7.0, `blueprint road/bg contrast too low: ${bpRoad} on ${bpBg}`);
  assert.ok(contrast(bpInk, bpBg) >= 7.0, `blueprint ink/bg contrast too low: ${bpInk} on ${bpBg}`);
  assert.ok(contrast(bpRoute, bpBg) >= 4.5, `blueprint route/bg contrast too low: ${bpRoute} on ${bpBg}`);

  const po = await mount({ theme: 'poster', background: '', roadColor: '', waterColor: '' }, hostTokens);
  const poBrand = cfgOf(po).brand;
  const poBg = poBrand.bg;
  const poRoad = poBrand.road;
  const poBand = poBrand.band;
  const poBandInk = poBrand.bandInk;
  assert.equal(poBg, '#faf9f5');
  assert.ok(contrast(poRoad, poBg) >= 3.5, `poster road/bg contrast too low: ${poRoad} on ${poBg}`);
  assert.ok(contrast(poBandInk, poBand) >= 4.5, `poster bandInk/band contrast too low: ${poBandInk} on ${poBand}`);

  // Themes with colours of their own take none from the brand.
  const lt = await mount({ theme: 'light' }, hostTokens);
  assert.equal(cfgOf(lt).brand, null);
});

test('a colourway repaints the whole map and preserves the custom inks for the return trip', { skip: SKIP }, async () => {
  const raw = { background: '#efe4ce', roadColor: '#123456', parkColor: '#95bd77', waterColor: '#e33986', view: '2,0,0' };
  for (const [surface, primary, secondary, text] of [
    ['#ffffff', '#da1889', '#818e44', '#09141a'],
    ['#09141a', '#25c2c2', '#d8b890', '#ffffff'],
    ['#787878', '#787878', '#787878', '#787878'],
  ]) {
    const tokens: Record<string, string | undefined> = { primary, secondary, surface, text };
    const rt = await mount({ ...raw, useColourway: true }, {
      tokens: { resolve: async (ref: string) => tokens[ref.replace(/^\{color\.semantic\.|\}$/g, '')] },
    });
    const cfg = cfgOf(rt);
    assert.equal(cfg.view, raw.view);
    assert.equal(cfg.brand.mat, surface);
    assert.ok(contrast(cfg.brand.road, cfg.brand.bg) >= 4.5);
    assert.ok(contrast(cfg.brand.water, cfg.brand.bg) >= 2);
    assert.equal(cfg.waterColor, '');
    await rt.setInput('useColourway', false);
    for (const [name, original] of Object.entries(raw)) assert.equal(cfgOf(rt)[name], original);
  }
});

test('motion is opt-in and only moving maps offer video', { skip: SKIP }, async () => {
  const still = await mount({});
  assert.equal(cfgOf(still).motion, 'still');
  assert.doesNotMatch(still.getHydrated(), /sm-clock/);
  const choices = inputById('motion').options as Array<{value: string; formats?: string[]}>;
  assert.ok(!choices.find(o => o.value === 'still')?.formats?.includes('mp4'));
  for (const motion of ['glide', 'layers']) {
    const rt = await mount({ motion });
    assert.equal(cfgOf(rt).motion, motion);
    assert.match(rt.getHydrated(), /sm-clock/);
    assert.ok(tool.manifest.render.formats.includes('mp4'));
  }
});

test('cutting water and isolating land do not erase the original map settings', { skip: SKIP }, async () => {
  const original = { frame: 'poster', showParks: true, showBuildings: true, showRail: true,
    showWater: true, transparentBg: true, view: '2,0,0', waterColor: '#123456' };
  const rt = await mount(original);
  assert.equal(cfgOf(rt).cutWater, false);
  await rt.setInput('mapStyle', 'cutout');
  const cut = cfgOf(rt);
  assert.ok(cut.cutWater && !cut.landOnly && cut.showParks && cut.showBuildings);
  assert.equal(cut.showWater, false);
  assert.equal(cut.transparentBg, false);
  assert.equal(cut.frame, 'poster');
  await rt.setInput('mapStyle', 'land');
  const land = cfgOf(rt);
  assert.ok(land.cutWater && land.landOnly && land.showCredit);
  assert.equal(land.frame, 'bleed');
  assert.ok(!land.showParks && !land.showBuildings && !land.showRail);
  await rt.setInput('mapStyle', 'full');
  for (const [name, v] of Object.entries(original)) assert.equal(cfgOf(rt)[name], v);
});

test('a coastline joins overlapping tiles, keeps islands and trims the park and building paths', { skip: SKIP }, () => {
  const window = vm.runInNewContext(readFileSync(join(TOOL_DIR, 'lib/cutout.min.js'), 'utf8') + '\n({ LollyMapCutout })');
  vm.runInNewContext(MAP_JS, { window });
  const { cutLand } = window.__smMap.parts;
  const page = { ox: 0, oy: 0, W: 10, H: 10 };
  const box = (x: number, y: number, w: number, h: number) =>
    [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  const paths = cutLand(page, {
    6: [box(500, -100, 650, 650), box(500, 450, 650, 650), box(600, 100, 100, 100).reverse()],
    10: [box(200, 20, 700, 380)],
    9: [box(600, 300, 100, 50)],
  });
  const corners = (path: string) => path.match(/[\d.]+,[\d.]+/g)?.sort();
  assert.deepEqual(corners(paths.land), ['0,0', '0,10', '5,0', '5,10', '6,1', '6,2', '7,1', '7,2']);
  assert.deepEqual(corners(paths[10]), ['2,0.2', '2,4', '5,0.2', '5,4', '6,1', '6,2', '7,1', '7,2']);
  assert.equal(paths[9], '');
  assert.equal(cutLand(page, { 6: [box(0, 0, 1000, 1000)] }).land, '');
  assert.deepEqual(corners(cutLand(page, {}).land), ['0,0', '0,10', '10,0', '10,10']);
});

test('formatCoords and niceScale helpers compute deterministic output', { skip: SKIP }, () => {
  const { formatCoords, niceScale } = mapParts();

  assert.equal(formatCoords([11.0767, 49.4521]), '49.4521\u00b0 N, 11.0767\u00b0 E');
  assert.equal(formatCoords([-111.6586, -33.8688]), '33.8688\u00b0 S, 111.6586\u00b0 W');

  const s1 = niceScale(700 / 900);
  assert.ok(s1.px >= 56 && s1.px <= 180, `scale bar width out of range: ${s1.px}`);
  assert.match(s1.label, /^\d+( m| km)$/);

  const s2 = niceScale(10000 / 900);
  assert.equal(s2.label, '1 km');
  assert.equal(niceScale(3500).label, '500 km', 'a bar for a whole country');
});

test('canonical input names align and curated examples include new styles', { skip: SKIP }, () => {
  const canonicalPath = join(ROOT, 'schemas', 'canonical-inputs.json');
  const canonical = JSON.parse(readFileSync(canonicalPath, 'utf8')) as {
    inputs: Record<string, { type: string }>;
  };
  for (const id of ['heading', 'subheading', 'background']) {
    const spec = canonical.inputs[id];
    assert.ok(spec, `canonical id "${id}" missing`);
    assert.equal(inputById(id).type, spec.type, `input "${id}" diverges from canonical type`);
  }

  const examples = tool.manifest.examples as Array<{ label: string; values: Record<string, unknown> }>;
  assert.ok(examples.length >= 8, 'expected at least 8 curated examples');
  const labels = examples.map(e => e.label);
  for (const kept of ['Paris in ink', 'Tokyo neon', 'Amsterdam canals', 'Brand-primary Berlin', 'Nuremberg morning run']) {
    assert.ok(labels.includes(kept), `legacy example "${kept}" removed`);
  }
  const themesUsed = new Set(examples.map(e => e.values.theme).filter(Boolean));
  assert.ok(themesUsed.has('sanctuary'));
  assert.ok(themesUsed.has('blueprint'));
  assert.ok(themesUsed.has('nordic'));
  const framesUsed = new Set(examples.map(e => e.values.frame).filter(Boolean));
  assert.ok(framesUsed.has('matted'));
  assert.ok(framesUsed.has('poster'));
  assert.ok(framesUsed.has('medallion'));
});

test('no forbidden vernacular characters in street-map sources', { skip: SKIP }, () => {
  const forbidden: Array<[string, RegExp]> = [
    ['em dash', /\u2014/],
    ['section sign', /\u00a7/],
    ['zero-width or hidden unicode', /[\u200b-\u200f\u202a-\u202e\ufeff]/],
  ];
  const files: Array<[string, string]> = [
    ['tool.json', TOOL_JSON],
    ['hooks.js', HOOKS_JS],
    ['template.html', TEMPLATE],
    ['lib/map.js', MAP_JS],
    ['styles.css', STYLES],
  ];
  for (const [name, content] of files) {
    for (const [label, re] of forbidden) {
      assert.equal(re.test(content), false, `${name} contains forbidden ${label}`);
    }
  }
});

test('transparentBg forwards through hooks and clears root, mat, and opening fills across frames', { skip: SKIP }, async () => {
  const starterBuf = readFileSync(join(TOOL_DIR, 'lib', 'starters', 'nuremberg.bin.gz'));
  const mountInDom = async (cfg: Record<string, unknown>, existingDom?: JSDOM) => {
    const dom = existingDom ?? new JSDOM('<!doctype html><body><div class="sm-root" id="sm-root"><div class="sm-map-wrap" id="sm-map"></div></div></body>');
    const win = dom.window as any;
    const origDecompress = globalThis.DecompressionStream;
    win.fetch = async () => ({
      ok: true,
      arrayBuffer: async () => starterBuf.buffer.slice(starterBuf.byteOffset, starterBuf.byteOffset + starterBuf.byteLength),
    });
    win.DecompressionStream = origDecompress;
    win.CustomEvent = dom.window.CustomEvent;
    if (!win.__smMap) {
      vm.runInNewContext(MAP_JS, {
        window: win,
        document: win.document,
        CustomEvent: dom.window.CustomEvent,
        fetch: win.fetch,
        Response,
        Blob,
        DecompressionStream: origDecompress,
        TextDecoder,
        console,
        navigator: { onLine: true },
        setTimeout,
        clearTimeout,
        requestAnimationFrame: () => 0,
        cancelAnimationFrame: () => {},
        matchMedia: () => ({ matches: true }),
        URL,
      });
    }
    const root = win.document.getElementById('sm-root');
    const ready = new Promise<void>((resolve, reject) => {
      win.document.addEventListener('tool:ready', () => resolve(), { once: true });
      win.document.addEventListener('tool:failed', (e: any) => reject(new Error(e.detail?.message ?? 'map failed')), { once: true });
    });
    win.__smMap.mount(root, cfg);
    await ready;
    const svg = root.querySelector('svg');
    assert.ok(svg, 'expected rendered svg');
    const rects = Array.from(svg.querySelectorAll('rect')) as Element[];
    return {
      dom,
      root,
      baseFill: rects[0]?.getAttribute('fill'),
      openingFill: svg.querySelector('.sm-frame-clip > rect')?.getAttribute('fill') ?? null,
      smBg: root.style.getPropertyValue('--sm-bg'),
    };
  };

  for (const frame of EXPECTED_FRAMES) {
    const rtOn = await mount({ city: 'Nuremberg', theme: 'light', frame, background: '#faf7f2', transparentBg: true });
    const cfgOn = cfgOf(rtOn);
    assert.equal(cfgOn.transparentBg, true, `${frame}: hooks.js must forward transparentBg=true`);

    const onRes = await mountInDom(cfgOn);
    assert.equal(onRes.baseFill, 'transparent', `${frame}: base rect must be transparent when transparentBg=true`);
    assert.equal(onRes.smBg, 'transparent', `${frame}: --sm-bg must be transparent when transparentBg=true`);
    if (frame === 'bleed') {
      assert.equal(onRes.openingFill, null, 'bleed has no frame opening');
    } else {
      assert.equal(onRes.openingFill, 'transparent', `${frame}: frame opening must be transparent when transparentBg=true`);
    }

    // Re-mounting with transparentBg=false restores opaque background (and framed defaults stay opaque).
    const rtOff = await mount({ city: 'Nuremberg', theme: 'light', frame, background: 'transparent', transparentBg: false });
    const cfgOff = cfgOf(rtOff);
    assert.equal(cfgOff.transparentBg, false, `${frame}: hooks.js must forward transparentBg=false`);
    const offRes = await mountInDom(cfgOff, onRes.dom);
    assert.equal(offRes.smBg, '', `${frame}: --sm-bg inline override clears when transparentBg=false`);
    if (frame === 'bleed') {
      assert.equal(offRes.baseFill, 'transparent', 'bleed with background="transparent" keeps transparent base rect');
    } else {
      assert.equal(offRes.baseFill, '#faf8f4', `${frame}: mat stays opaque when transparentBg=false`);
      assert.equal(offRes.openingFill, '#f5f2ec', `${frame}: opening stays opaque when transparentBg=false`);
    }
    onRes.dom.window.close();
  }

  // Brand-derived themes clear --sm-bg on transparentBg=true and restore it on false.
  const brandHost = {
    tokens: {
      resolve: async (ref: string) => ({
        '{color.semantic.primary}': '#3b4cca',
        '{color.semantic.secondary}': '#0088a9',
        '{color.semantic.surface}': '#faf9f5',
        '{color.semantic.text}': '#18181b',
      }[ref] ?? null),
    },
  };
  const bpOn = await mount({ city: 'Nuremberg', theme: 'blueprint', frame: 'poster', transparentBg: true }, brandHost);
  const bpOnRes = await mountInDom(cfgOf(bpOn));
  assert.equal(bpOnRes.smBg, 'transparent', 'blueprint poster clears --sm-bg when transparentBg=true');
  assert.equal(bpOnRes.baseFill, 'transparent', 'blueprint poster clears outer mat');
  assert.equal(bpOnRes.openingFill, 'transparent', 'blueprint poster clears opening');
  const posterBand = bpOnRes.root.querySelector('.sm-chrome rect');
  assert.ok(posterBand && posterBand.getAttribute('fill') !== 'transparent', 'poster title band stays opaque');
  const bpOff = await mount({ city: 'Nuremberg', theme: 'blueprint', frame: 'poster', transparentBg: false }, brandHost);
  const bpOffRes = await mountInDom(cfgOf(bpOff), bpOnRes.dom);
  assert.equal(bpOffRes.smBg, cfgOf(bpOff).brand.mat, 'blueprint poster restores brand mat --sm-bg');
  bpOnRes.dom.window.close();
});

test('place and style come first, with fine adjustments in named sections', { skip: SKIP }, () => {
  const inputs = tool.manifest.inputs as Array<{ id: string; section?: string }>;
  assert.deepEqual(inputs.filter((i) => !i.section).map((i) => i.id), ['city', 'mapStyle', 'useColourway', 'motion']);
  const sections = [...new Set(inputs.map((i) => i.section).filter(Boolean))];
  assert.deepEqual(sections, ['Map style', 'Frame & title', 'Roads & water', 'Buildings, parks & railways', 'Route']);
  // A section is one run of inputs: a name that came back later would be drawn twice.
  assert.equal(inputs.filter((i, n) => i.section !== inputs[n - 1]?.section).length, sections.length);
  assert.equal(inputs[0]?.id, 'city');
});
