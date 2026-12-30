// SPDX-License-Identifier: MPL-2.0
/**
 * Large text on the /info pages. The app's setting reaches a static page as
 * html[data-a11y-text="large"], which has to raise --a11y-fs.
 *
 *  1. THE CASCADE. The default, `--a11y-fs:1`, is outside every cascade layer, and a value
 *     inside a layer loses to one outside whatever its selector. The large value was inside
 *     `@layer views` once, so the setting did nothing on any guide.
 *  2. THE LANDING. Its reading text multiplies by the same factor. Text drawn in cqw or vw is
 *     part of a picture or a display heading and stays at its size.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path: string): string => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf-8');

test('the large text value is outside the layers, like the default it replaces', () => {
  const src = read('docs/build.ts');
  const rule = src.indexOf('html[data-a11y-text="large"]{--a11y-fs:1.2}');
  assert.ok(rule > 0, 'docs/build.ts sets --a11y-fs for large text');
  assert.ok(src.indexOf('--a11y-fs:1;') < rule, 'the default comes first');
  const order = src.lastIndexOf('@layer base, primitives', rule);
  assert.ok(order > 0, 'the rule follows the layer order statement');
  assert.doesNotMatch(src.slice(order, rule), /^@layer [a-z]+ \{/m, 'a layer opens before the rule, so the rule may be inside one');
});

test('reading text on the landing grows with large text', () => {
  const css = read('shells/web/src/styles/parts/info-form.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const fixed: string[] = [];
  for (const [, value] of css.matchAll(/\bfont-size:\s*([^;}]+)/g)) {
    const px = /^(?:clamp\(\s*)?([\d.]+)px/.exec(value!.trim());
    if (px && Number(px[1]) <= 19) fixed.push(value!.trim());
  }
  assert.deepEqual(fixed, [], 'write these as calc(<size> * var(--a11y-fs, 1))');
});
