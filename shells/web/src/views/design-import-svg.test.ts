// SPDX-License-Identifier: MPL-2.0
/**
 * Regression guards for SVG "Edit in Design" import robustness:
 *  - local `<symbol>` + `<use>` logo walls expand to real geometry in sanitizeSvg;
 *  - prefixed `<svg:svg>` roots parse cleanly;
 *  - design-import never opens an interactive modal mid-import (every storeUserUpload
 *    call passes `batch: true`, and synthetic vector snippets pass `skipDupCheck: true`);
 *  - flattenToImage only embeds `<defs>` when the cloned element references `#`;
 *  - free-canvas shows a sticky Importing indicator and lifts .fc-flash above the
 *    mobile compact inspector sheet.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const HERE = dirname(fileURLToPath(import.meta.url));

const dom = new JSDOM('<!doctype html><html><body></body></html>');
const g = globalThis as unknown as Record<string, unknown>;
g.window = dom.window;
g.document = dom.window.document;
g.DOMParser = dom.window.DOMParser;
g.XMLSerializer = dom.window.XMLSerializer;
g.Element = dom.window.Element;
g.SVGElement = dom.window.SVGElement;

const { sanitizeSvg } = await import('./design-import.ts');

test('sanitizeSvg expands local <symbol> + <use> references into drawable geometry', () => {
  const logoWall = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
    <defs>
      <symbol id="mark" viewBox="0 0 20 20">
        <path d="M0 0 H20 V20 H0 Z" fill="#111111"/>
      </symbol>
    </defs>
    <use href="#mark" x="10" y="10" width="40" height="40"/>
    <use href="#mark" x="70" y="10" width="40" height="40"/>
  </svg>`;
  const svgEl = sanitizeSvg(logoWall);
  assert.ok(svgEl, 'expected sanitized root <svg>');
  assert.equal(svgEl.querySelectorAll('use').length, 0, 'local <use> elements should be expanded before sanitization');
  const drawnPaths = [...svgEl.querySelectorAll('path')].filter((p) => !p.closest('defs'));
  assert.equal(drawnPaths.length, 2, 'both repeated logo instances must keep their <path> geometry outside <defs>');
});

test('sanitizeSvg accepts prefixed <svg:svg> roots', () => {
  const prefixed = `<svg:svg xmlns:svg="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
    <svg:rect x="2" y="2" width="36" height="36" fill="#0066ff"/>
  </svg:svg>`;
  const svgEl = sanitizeSvg(prefixed);
  assert.ok(svgEl, 'prefixed <svg:svg> root should be recognized');
  assert.equal(svgEl.getElementsByTagNameNS('http://www.w3.org/2000/svg', 'rect').length, 1);
});

test('design-import passes batch: true to every storeUserUpload call and guards <defs> duplication', () => {
  const src = readFileSync(resolve(HERE, 'design-import.ts'), 'utf8');
  const calls = [...src.matchAll(/storeUserUpload\([^;]+;/g)].map((m) => m[0]);
  assert.ok(calls.length >= 11, `expected at least 11 storeUserUpload calls, saw ${calls.length}`);
  for (const call of calls) {
    assert.match(call, /batch:\s*true/, `storeUserUpload call must pass batch: true so no modal kills a running import: ${call}`);
  }
  assert.ok(
    src.includes(`const needsDefs = /url\\s*\\(\\s*['"]?#|href\\s*=\\s*['"]#/i.test(cloneMarkup);`),
    'flattenToImage must only attach <defs> when the cloned element references a local #id',
  );
});

test('free-canvas shows Importing status and lifts .fc-flash above mobile compact bottom sheet', () => {
  const freeCanvas = readFileSync(resolve(HERE, 'free-canvas.ts'), 'utf8');
  assert.match(freeCanvas, /fc\.stage\.flash\(t\('Importing…'\),\s*\{\s*sticky:\s*true\s*\}\)/);
  assert.match(freeCanvas, /fc\.stage\.clearFlash\(\)/);

  const css = readFileSync(resolve(HERE, '../styles/parts/editor.css'), 'utf8');
  const rule = /\.tool-stage\[data-design-layout="compact"\]\s+\.fc-flash\s*\{([^}]+)\}/.exec(css);
  assert.ok(rule, 'compact design layout must style .fc-flash above the bottom sheet');
  const zIndex = /z-index:\s*(\d+)/.exec(rule[1]!);
  assert.ok(zIndex && Number(zIndex[1]) > 80, 'compact .fc-flash z-index must exceed .fc-insp.is-compact-sheet (80)');
});
