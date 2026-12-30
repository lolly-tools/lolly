// SPDX-License-Identifier: MPL-2.0
/**
 * The cascade layer order is stated twice, and the two must agree.
 *
 * styles/app.css declares the order for the stylesheet. index.html declares the
 * same line in the document, ahead of every stylesheet, because a layer is ranked
 * where it is FIRST named: a build that links a view chunk's stylesheet before the
 * main one (both Tauri shells do) otherwise meets `@layer views` first and ranks
 * it lowest. In the 1.2.1 iPhone app that put `views` under `chrome`, so the shared
 * profile button kept its fixed corner pin inside the stage rail and sat half
 * behind it, and the rail's fold never applied.
 *
 * Run directly:
 *   node --test shells/web/src/styles/layer-order-contract.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_DIR = dirname(dirname(dirname(fileURLToPath(import.meta.url)))); // this file lives at src/styles/
const SRC_DIR = join(WEB_DIR, 'src');

const ORDER = /@layer\s+([\w-]+(?:\s*,\s*[\w-]+)+)\s*;/;
const names = (statement: string): string[] => statement.split(',').map((name) => name.trim());

const APP_CSS = readFileSync(join(SRC_DIR, 'styles/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const HTML = readFileSync(join(WEB_DIR, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');

function walkCss(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'vendor') continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walkCss(p, out);
    else if (entry.name.endsWith('.css')) out.push(p);
  }
  return out;
}

const UNLAYERED_EXEMPT = new Set([
  'styles/app.css',
  'styles/fonts.css',
  'styles/tokens.css',
  'styles/parts/native-titlebar.css',
  // Read verbatim by the static /info site, which has no layers. The app only loads it
  // through styles/parts/docs-credential-app.css, which imports it into the views layer.
  'styles/parts/docs-credential.css',
]);

test('index.html states the same layer order as app.css', () => {
  const sheet = ORDER.exec(APP_CSS);
  const page = ORDER.exec(HTML);
  assert.ok(sheet, 'styles/app.css declares the layer order');
  assert.ok(page, 'index.html declares the layer order in a <style> of its own');
  assert.deepEqual(names(page[1]!), names(sheet[1]!), 'the two statements list the same layers in the same order');
});

test('the statement comes before anything in the document that can name a layer', () => {
  const at = HTML.search(ORDER);
  const firstSheet = HTML.search(/<link\b[^>]*\brel=["']stylesheet["']/);
  assert.ok(at >= 0 && firstSheet >= 0, 'index.html has the statement and a stylesheet link');
  assert.ok(at < firstSheet, 'the layer order is stated before the first stylesheet link');
  // A build adds its stylesheet links at the end of <head>, and a script can add a
  // <style> while the head parses, so the statement leads the head.
  const before = HTML.slice(HTML.indexOf('<head>'), HTML.lastIndexOf('<style', at));
  assert.doesNotMatch(before, /<script\b|<link\b|<style\b/, 'nothing that loads or runs sits between <head> and the statement');
});

test('every stylesheet is layered and uses only declared layer names', () => {
  const sheet = ORDER.exec(APP_CSS);
  assert.ok(sheet, 'styles/app.css declares the layer order');
  const declared = new Set(names(sheet[1]!));

  const appLayered = new Set<string>();
  const undeclared: string[] = [];
  for (const m of APP_CSS.matchAll(/@import\s+['"]([^'"]+)['"]([^;]*);/g)) {
    const rel = relative(SRC_DIR, resolve(join(SRC_DIR, 'styles'), m[1]!)).split(sep).join('/');
    const layerMatch = /\blayer\(\s*([\w-]+)\s*\)/.exec(m[2]!);
    if (layerMatch) {
      appLayered.add(rel);
      if (!declared.has(layerMatch[1]!)) undeclared.push(`styles/app.css -> layer(${layerMatch[1]})`);
    }
  }

  const unlayered: string[] = [];
  for (const file of walkCss(SRC_DIR)) {
    const rel = relative(SRC_DIR, file).split(sep).join('/');
    if (UNLAYERED_EXEMPT.has(rel)) continue;
    const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const blockLayers = [...text.matchAll(/@layer\s+([\w-]+)\s*\{/g)].map(m => m[1]!);
    const importLayers = [...text.matchAll(/@import\s+[^;]*\blayer\(\s*([\w-]+)\s*\)\s*;/g)].map(m => m[1]!);
    for (const name of [...blockLayers, ...importLayers]) {
      if (!declared.has(name)) undeclared.push(`${rel} -> @layer ${name}`);
    }
    if (appLayered.has(rel)) continue;
    if (blockLayers.length === 0 && importLayers.length === 0) {
      unlayered.push(rel);
      continue;
    }
    // Check that no rule sits outside a top-level @layer block or @import.
    let i = 0;
    let outside = false;
    while (i < text.length) {
      while (i < text.length && /\s/.test(text[i]!)) i++;
      if (i >= text.length) break;
      const rest = text.slice(i);
      const imp = /^@import\s+[^;]+;/.exec(rest);
      if (imp) { i += imp[0].length; continue; }
      const blk = /^@layer\s+[\w-]+\s*\{/.exec(rest);
      if (!blk) { outside = true; break; }
      i += blk[0].length;
      let depth = 1;
      let q = '';
      while (i < text.length && depth > 0) {
        const ch = text[i]!;
        if (q) { if (ch === '\\') i++; else if (ch === q) q = ''; }
        else if (ch === '"' || ch === "'") q = ch;
        else if (ch === '{') depth++;
        else if (ch === '}') depth--;
        i++;
      }
    }
    if (outside) unlayered.push(`${rel} (has rules outside @layer)`);
  }

  assert.deepEqual(unlayered, [], 'every non-exempt stylesheet must sit inside a cascade layer');
  assert.deepEqual(undeclared, [], 'every stylesheet layer must be declared in styles/app.css');
});

test('no sheet opens a layer inside itself', () => {
  // `@layer views { ... @layer views { ... } }` makes `views.views`, which loses to every
  // plain rule in `views`. Wrapping whole sheets did that to the end of timeline.css, and
  // the timeline's More tools menu lost its row widths and icons.
  const nested: string[] = [];
  for (const file of walkCss(SRC_DIR)) {
    const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const open: string[] = [];
    for (const m of css.matchAll(/@layer\s+([\w.-]+)\s*\{|\{|\}/g)) {
      if (m[0] === '}') open.pop();
      else {
        if (m[1] && open.includes(m[1])) nested.push(`${relative(WEB_DIR, file)}: ${m[1]}`);
        open.push(m[1] ?? '');
      }
    }
  }
  assert.deepEqual(nested, []);
});
