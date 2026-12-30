// SPDX-License-Identifier: MPL-2.0
/**
 * The brand theme is dark (brand-vars.ts always declares `color-scheme: dark` there), so
 * every rule the docs pages have for the dark theme needs a brand one. Without it the
 * in-app docs stayed cream with dark ink inside a dark app.
 *
 * Run directly:  node --test shells/web/src/styles/docs-dark-themes.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SHEETS = ['docs', 'docs-components', 'info-form', 'info-tenets', 'docs-landing', 'docs-prose', 'docs-credential'];

for (const name of SHEETS) test(`${name}.css: each dark-theme selector answers to the brand theme too`, () => {
  const css = readFileSync(new URL(`./parts/${name}.css`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const all = css.replace(/\s+/g, ' ');
  const missing: string[] = [];
  let seen = 0;
  for (const [, selector] of all.matchAll(/([^{}]*\[data-theme=["']dark["']\][^{}]*)\{/g)) {
    seen++;
    for (const arm of selector!.split(/,(?![^(]*\))/)) {
      if (!/data-theme=["']dark["']/.test(arm) || /data-theme=["']brand["']/.test(arm)) continue;
      const twin = arm.trim().replace(/data-theme=(["'])dark\1/g, 'data-theme=$1brand$1');
      if (!all.includes(twin)) missing.push(arm.trim());
    }
  }
  assert.ok(seen, 'the sheet has dark rules to check');
  assert.deepEqual(missing, []);
});
