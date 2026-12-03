// SPDX-License-Identifier: MPL-2.0
/**
 * Depth and manner contract (plan 384 M3 and M4): static guards like
 * a11y-prefs-contract.test.ts, plus unit tests for lib/ui-manner.ts.
 *
 *   1. Every `data-ui-depth` rule in every stylesheet is attribute-gated on
 *      `<html>` (dormant unless the design system states a depth), never
 *      inverted with `:not([data-ui-depth...])` or `:not([data-a11y...])`,
 *      and never targets the render canvas or an export stage.
 *   2. Flat depth points the five drop shadows at `var(--edge)` while leaving
 *      focus rings and the dialog scrim untouched.
 *   3. `--radius-round` stays a constant `999px` so circular controls remain
 *      round even on 0px corners (D6).
 *   4. index.html's pre-paint mirror reads the exact keys lib/ui-manner.ts
 *      writes and steps aside under High contrast.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/ui-depth-contract.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

import {
  DEPTH_CACHE_KEY, MODE_CACHE_KEY, UI_DEPTH_ATTR,
  applyUiDepth, syncUiDepth, uiDepthValue, uiModeValue,
} from './ui-manner.ts';

const SRC_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const WEB_DIR = dirname(SRC_DIR);
const PROTECTED = [
  '.tool-canvas', '#tool-canvas', '#tool-canvas-outer', '#tool-content',
  '.pro-export-canvas', '.me-canvas', '.me-scale',
] as const;

function allCssFiles(dir: string): Array<{ rel: string; text: string }> {
  const out: Array<{ rel: string; text: string }> = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...allCssFiles(full));
    else if (entry.name.endsWith('.css')) {
      out.push({
        rel: relative(SRC_DIR, full).split(sep).join('/'),
        text: readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''),
      });
    }
  }
  return out;
}

const ALL_CSS = allCssFiles(join(SRC_DIR, 'styles'));
const TOKENS_CSS = ALL_CSS.find((f) => f.rel === 'styles/tokens.css')!.text;
const INDEX_HTML = readFileSync(join(WEB_DIR, 'index.html'), 'utf8');

test('every data-ui-depth selector in every stylesheet hangs off <html>, is gated to flat/lit, and skips protected surfaces', () => {
  let seen = 0;
  for (const { rel, text } of ALL_CSS) {
    assert.equal(/:not\([^)]*data-ui-depth/.test(text), false, `${rel}: never invert data-ui-depth`);
    for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = m[1]!.trim();
      if (!sel.includes(UI_DEPTH_ATTR)) continue;
      seen++;
      for (const arm of sel.split(',')) {
        const trimmed = arm.trim();
        assert.match(trimmed, /^html\[data-ui-depth="(?:flat|lit)"\]/, `${rel}: "${trimmed}" must hang off <html> with a gated value`);
        assert.equal(/:not\([^)]*data-a11y/.test(trimmed), false, `${rel}: "${trimmed}" must not invert data-a11y`);
        for (const p of PROTECTED) {
          assert.equal(trimmed.includes(p), false, `${rel}: "${trimmed}" must not target ${p}`);
        }
      }
    }
  }
  assert.ok(seen >= 3, `expected flat depth blocks in tokens.css, welcome-hero.css and featured.css, found ${seen}`);
});

test('flat depth points the five drop shadows at var(--edge) and keeps focus rings and dialog scrim', () => {
  const m = /html\[data-ui-depth="flat"\]\s*\{([^}]*)\}/.exec(TOKENS_CSS);
  assert.ok(m, 'tokens.css defines html[data-ui-depth="flat"]');
  const body = m[1]!;
  for (const n of ['1', '2', '3', '4', '5']) {
    assert.match(body, new RegExp(`--shadow-${n}:\\s*var\\(--edge\\);`), `--shadow-${n} points at var(--edge)`);
  }
  assert.equal(body.includes('--ring-focus'), false, 'focus rings stay untouched');
  assert.equal(body.includes('--backdrop'), false, 'dialog scrim stays untouched');
  assert.match(TOKENS_CSS, /--radius-round:\s*999px;/, 'round stays round even on 0px corners (D6)');
});

test('index.html mirrors the exact depth and mode keys lib/ui-manner.ts writes', () => {
  assert.ok(INDEX_HTML.includes(`localStorage.getItem('${DEPTH_CACHE_KEY}')`), 'pre-paint reads DEPTH_CACHE_KEY');
  assert.ok(INDEX_HTML.includes(`localStorage.getItem('${MODE_CACHE_KEY}')`), 'pre-paint reads MODE_CACHE_KEY');
  assert.ok(INDEX_HTML.includes(`setAttribute('${UI_DEPTH_ATTR}'`), 'pre-paint sets UI_DEPTH_ATTR');
});

test('uiDepthValue and uiModeValue accept only their two words', () => {
  assert.equal(uiDepthValue('flat'), 'flat');
  assert.equal(uiDepthValue(' LIT '), 'lit');
  assert.equal(uiDepthValue('none'), null);
  assert.equal(uiDepthValue(0), null);
  assert.equal(uiModeValue('dark'), 'dark');
  assert.equal(uiModeValue(' Light '), 'light');
  assert.equal(uiModeValue('brand'), null);
  assert.equal(uiModeValue(null), null);
});

test('applyUiDepth sets the attribute only when stated and steps aside under High contrast', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    },
    configurable: true,
  });
  try {
    applyUiDepth(null);
    assert.equal(dom.window.document.documentElement.hasAttribute(UI_DEPTH_ATTR), false, 'absent when unstated');
    assert.equal(store.has(DEPTH_CACHE_KEY), false);

    applyUiDepth('flat');
    assert.equal(dom.window.document.documentElement.getAttribute(UI_DEPTH_ATTR), 'flat');
    assert.equal(store.get(DEPTH_CACHE_KEY), 'flat');

    dom.window.document.documentElement.dataset.a11yContrast = 'high';
    syncUiDepth();
    assert.equal(dom.window.document.documentElement.hasAttribute(UI_DEPTH_ATTR), false, 'steps aside under High contrast');

    delete dom.window.document.documentElement.dataset.a11yContrast;
    syncUiDepth();
    assert.equal(dom.window.document.documentElement.getAttribute(UI_DEPTH_ATTR), 'flat', 'returns when High contrast turns off');

    applyUiDepth(null);
    assert.equal(dom.window.document.documentElement.hasAttribute(UI_DEPTH_ATTR), false);
  } finally {
    Object.defineProperty(globalThis, 'document', { value: prevDoc, configurable: true });
    Object.defineProperty(globalThis, 'localStorage', { value: prevStorage, configurable: true });
  }
});
