// SPDX-License-Identifier: MPL-2.0
/**
 * Side safe-area DRIFT GUARDS: the chrome that is pinned to the left or right
 * edge of the screen, and the variable reference that keeps each piece out from
 * under a bar the system holds on that edge.
 *
 * Why this exists. index.html ships viewport-fit=cover, so the page fills the
 * whole display. Some devices hold a vertical system bar on ONE side edge for
 * the life of the window: the iPhone Duo draws its clock and status column down
 * the right edge of both displays and reports the column as an 84px right inset
 * with the left at 0, in portrait as well as landscape. A notch in landscape is
 * the older case of the same thing. A control at `right: var(--chrome-inset)`
 * sits under that column, where the system takes the touch.
 *
 * The rules the sheets follow, which this file pins:
 *
 *   1. ONE MECHANISM. tokens.css resolves --safe-left and --safe-right from the
 *      environment, and derives --chrome-inset-left and --chrome-inset-right for
 *      the floating top row. No sheet reads the device, the width or the
 *      orientation to decide a side inset.
 *   2. EACH SIDE ON ITS OWN. A left-edge declaration reads the left inset and a
 *      right-edge declaration the right one. One side carries the whole inset
 *      and the other carries none, so a shared or mirrored value is wrong.
 *   3. NO PLAIN --chrome-inset ON AN EDGE. That token is the gutter with no
 *      system bar; an edge offset written with it alone is the defect.
 *   4. ZERO IS FREE. Every reference is a sum or a max() with the inset, so with
 *      no inset (a desktop, a phone in portrait) each value computes as before.
 *   5. STATED ONCE. base.css holds every page between the bars with one rule on
 *      the page's own container, and does the same for a modal dialog. A page
 *      that pads its container itself answers for the bars in that rule, and
 *      nothing inside a page that already stands clear adds the inset again.
 *   6. THE MIDDLE MOVES TOO. A box centred on the screen is centred between the
 *      bars instead: --side-clear-w is the width left and --side-clear-shift is
 *      how far the middle moves.
 *
 * Structural like mobile-chrome-contract.test.ts: no distance is pinned, only
 * the reference a later edit drops by accident while retuning one.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/styles/side-safe-area-contract.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC_DIR = dirname(dirname(fileURLToPath(import.meta.url))); // this file lives at src/styles/

// ── Reading ──────────────────────────────────────────────────────────────────

/** Comments blanked with newlines preserved, so reported line numbers stay true. */
function decomment(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

const cache = new Map<string, string>();
/** One sheet's text, comments blanked. `rel` is relative to src/. */
function read(rel: string): string {
  let text = cache.get(rel);
  if (text === undefined) {
    text = decomment(readFileSync(join(SRC_DIR, rel), 'utf8'));
    cache.set(rel, text);
  }
  return text;
}

/** Every stylesheet under src/, relative to src/. */
function allSheets(dir = SRC_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return allSheets(full);
    return entry.name.endsWith('.css') ? [relative(SRC_DIR, full)] : [];
  });
}

interface Rule { selector: string; body: string; at: string[]; line: number }

/** Flat rule list, the same shallow parser as mobile-chrome-contract.test.ts. */
function rules(css: string): Rule[] {
  const out: Rule[] = [];
  const at: string[] = [];
  let prelude = '';
  let line = 1;
  let i = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '\n') line++;
    if (ch === '{') {
      const head = prelude.trim();
      prelude = '';
      if (head.startsWith('@')) { at.push(head); i++; continue; }
      let depth = 1;
      let body = '';
      i++;
      while (i < css.length && depth > 0) {
        if (css[i] === '{') depth++;
        else if (css[i] === '}') { depth--; if (depth === 0) break; }
        if (css[i] === '\n') line++;
        body += css[i];
        i++;
      }
      out.push({ selector: head.replace(/\s+/g, ' '), body, at: [...at], line });
      i++;
      continue;
    }
    if (ch === '}') { at.pop(); prelude = ''; i++; continue; }
    prelude += ch;
    i++;
  }
  return out;
}

/** Declared `prop: value` pairs in a block body (custom properties included). */
function decls(body: string): Array<[string, string]> {
  return body.split(';').flatMap((chunk) => {
    const m = /^\s*([-\w]+)\s*:\s*([\s\S]*)$/.exec(chunk);
    return m ? [[m[1]!, m[2]!.trim()] as [string, string]] : [];
  });
}

/** Split a selector list on TOP-LEVEL commas only. */
function arms(selector: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of selector) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((a) => a.trim()).filter(Boolean);
}

/** Does this rule style `.cls` itself (the last compound of an arm, no pseudo-element)? */
function targets(rule: Rule, cls: string): boolean {
  const token = new RegExp(`\\.${cls}(?![-\\w])`);
  return arms(rule.selector).some((arm) => {
    // Spaces inside :is(.a, .b) belong to the one compound, not between two.
    const last = arm.replace(/\([^()]*\)/g, (list) => list.replace(/\s+/g, '')).split(/[\s>+~]+/).pop() ?? '';
    return token.test(last) && !last.includes('::');
  });
}

const where = (file: string, rule: Rule): string => `${file}:${rule.line} ${rule.selector}`;

// ── 1. The tokens ────────────────────────────────────────────────────────────

test('tokens.css derives each chrome inset from its own side only', () => {
  const root = rules(read('styles/tokens.css')).filter((r) => r.selector === ':root');
  const value = (name: string): string => {
    const hit = root.flatMap((r) => decls(r.body)).find(([p]) => p === name);
    assert.ok(hit, `tokens.css must define ${name}`);
    return hit[1];
  };
  for (const side of ['left', 'right'] as const) {
    const other = side === 'left' ? 'right' : 'left';
    const safe = value(`--safe-${side}`);
    assert.match(safe, new RegExp(`env\\(\\s*safe-area-inset-${side}\\b`), `--safe-${side} reads its own environment inset`);
    assert.doesNotMatch(safe, new RegExp(`safe-area-inset-${other}\\b`), `--safe-${side} must not read the ${other} inset`);
    const chrome = value(`--chrome-inset-${side}`);
    assert.match(chrome, new RegExp(`var\\(\\s*--safe-${side}\\b`), `--chrome-inset-${side} reads --safe-${side}`);
    assert.doesNotMatch(chrome, new RegExp(`--safe-${other}\\b`), `--chrome-inset-${side} must not read --safe-${other}`);
    // The gutter stays the floor, so no inset means the old distance exactly.
    assert.match(chrome, /^max\(\s*var\(\s*--chrome-inset\s*\)/, `--chrome-inset-${side} keeps --chrome-inset as its floor`);
  }
  // What is left between the bars, and how far its middle sits from the screen's.
  // The signs matter: a bar on the left moves the middle right, which is a positive translate.
  const flat = (name: string): string => value(name).replace(/\s+/g, '');
  assert.equal(flat('--side-clear-w'), 'calc(100vw-var(--safe-left)-var(--safe-right))');
  assert.equal(flat('--side-clear-shift'), 'calc((var(--safe-left)-var(--safe-right))/2)');
});

// ── 2 and 3. Every sheet ─────────────────────────────────────────────────────

/** Physical and logical properties that place or pad one inline edge. */
const EDGE_PROPS = /^(left|right|inset|inset-inline|inset-inline-start|inset-inline-end|margin-left|margin-right|padding-left|padding-right)$/;

test('no edge offset is written with the plain --chrome-inset', () => {
  const offenders: string[] = [];
  for (const file of allSheets()) {
    for (const rule of rules(read(file))) {
      for (const [prop, value] of decls(rule.body)) {
        if (EDGE_PROPS.test(prop) && /var\(\s*--chrome-inset\s*[,)]/.test(value)) {
          offenders.push(`${where(file, rule)} { ${prop}: ${value} }`);
        }
      }
    }
  }
  assert.deepEqual(offenders, [],
    'An edge-pinned control must use --chrome-inset-left or --chrome-inset-right, which stand inside a system bar on that side:\n  ' +
    offenders.join('\n  '));
});

test('a left-edge declaration never reads the right inset, nor a right-edge one the left', () => {
  const offenders: string[] = [];
  const wrong: Record<string, RegExp> = {
    left: /--(?:safe|chrome-inset)-right\b/,
    'padding-left': /--(?:safe|chrome-inset)-right\b/,
    'margin-left': /--(?:safe|chrome-inset)-right\b/,
    right: /--(?:safe|chrome-inset)-left\b/,
    'padding-right': /--(?:safe|chrome-inset)-left\b/,
    'margin-right': /--(?:safe|chrome-inset)-left\b/,
  };
  for (const file of allSheets()) {
    for (const rule of rules(read(file))) {
      for (const [prop, value] of decls(rule.body)) {
        const bad = wrong[prop];
        if (bad?.test(value)) offenders.push(`${where(file, rule)} { ${prop}: ${value} }`);
      }
    }
  }
  assert.deepEqual(offenders, [],
    'The two side insets are unrelated values; each edge reads its own:\n  ' + offenders.join('\n  '));
});

/** The values of one declaration, split on top-level spaces (`calc()` stays whole). */
function parts(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of value.replace(/\s*!important\s*$/, '')) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) { if (cur) out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

const ANY_LEFT = /--(?:safe|chrome-inset)-left\b/;
const ANY_RIGHT = /--(?:safe|chrome-inset)-right\b/;

test('a four-side shorthand holds the right inset second and the left inset fourth', () => {
  // `padding: top right bottom left`. The two are easy to swap, and swapped they look
  // right on a screen with a bar on neither side. A shorter form gives both sides one
  // value, and one side's inset on both sides is wrong on every device that has a bar.
  const offenders: string[] = [];
  for (const file of allSheets()) {
    for (const rule of rules(read(file))) {
      for (const [prop, value] of decls(rule.body)) {
        if (!/^(padding|margin|inset)$/.test(prop) || !(ANY_LEFT.test(value) || ANY_RIGHT.test(value))) continue;
        const p = parts(value);
        const ok = p.length === 4 && !ANY_LEFT.test(p[0]! + p[1]! + p[2]!) && !ANY_RIGHT.test(p[0]! + p[2]! + p[3]!);
        if (!ok) offenders.push(`${where(file, rule)} { ${prop}: ${value} }`);
      }
    }
  }
  assert.deepEqual(offenders, [], 'Each side of a shorthand reads its own inset:\n  ' + offenders.join('\n  '));
});

// ── The page container ───────────────────────────────────────────────────────

/** Views that draw to both edges and place their own controls (guarded one by one below). */
const EDGE_TO_EDGE = ['tool-view', 'gallery-view', 'catalog-view', 'projects-view', 'docs-view'];

test('one rule in base.css holds every page between the side bars', () => {
  const shared = rules(read('styles/parts/base.css')).filter((r) =>
    r.selector.startsWith('.app-view') && decls(r.body).some(([p]) => p === 'padding-left' || p === 'padding-right'));
  assert.equal(shared.length, 1, 'base.css states the allowance once');
  const rule = shared[0]!;
  const not = /^\.app-view:not\(([^()]*)\)$/.exec(rule.selector);
  assert.ok(not, `the shared rule is .app-view:not(...), not "${rule.selector}"`);
  assert.deepEqual(arms(not[1]!).map((a) => a.slice(1)).sort(), [...EDGE_TO_EDGE].sort(),
    'a view leaves the shared rule only when it places its own controls; add it here and to SIDE_SURFACES together');
  assert.ok(!rule.at.some((a) => a.startsWith('@media')), 'the rule holds at every width');
  assert.deepEqual(Object.fromEntries(decls(rule.body)),
    { 'padding-left': 'var(--safe-left)', 'padding-right': 'var(--safe-right)' });
});

/** The classes main.ts puts on the page container, one route at a time. */
function pageClasses(): string[] {
  const main = readFileSync(join(SRC_DIR, 'main.ts'), 'utf8');
  const found = [...main.matchAll(/viewClasses:\s*\[([^\]]*)\]/g)].flatMap((m) => [...m[1]!.matchAll(/'([-\w]+)'/g)].map((c) => c[1]!));
  assert.ok(found.length > 20, 'main.ts names the page classes in its route table');
  return [...new Set(found)];
}

test('a page that pads its own container still answers for the side bars', () => {
  // The shared rule sits in the first layer, so any side padding on the same element
  // replaces the allowance. Each page class is checked in every sheet and at every width.
  // Batch is left out: everything there is in .pro-wrap, which is laid on the screen and
  // checked in the next test. `.platform-layout` is a column inside the page that some
  // utilities name after the page.
  const offenders: string[] = [];
  const own = pageClasses().filter((c) => !EDGE_TO_EDGE.includes(c) && c !== 'pro-view');
  for (const file of allSheets()) {
    const inPage = rules(read(file)).filter((r) => !/\.platform-layout\b/.test(r.selector));
    for (const cls of own) {
      for (const rule of inPage.filter((r) => targets(r, cls))) {
        for (const [prop, value] of decls(rule.body)) {
          const left = /^padding(-left|-inline|-inline-start|-inline-end)?$/.test(prop);
          const right = /^padding(-right|-inline|-inline-start|-inline-end)?$/.test(prop);
          if ((left && !ANY_LEFT.test(value)) || (right && !ANY_RIGHT.test(value))) {
            offenders.push(`${where(file, rule)} { ${prop}: ${value} }`);
          }
        }
      }
    }
  }
  assert.deepEqual(offenders, [],
    'Side padding on the page container replaces the shared allowance, so the rule must carry both insets:\n  ' + offenders.join('\n  '));
});

test('nothing inside a page that already stands clear adds the inset again', () => {
  // Batch: base.css pads .pro-wrap with an important rule, and every row is inside.
  const wrap = rules(read('styles/parts/base.css')).filter((r) => targets(r, 'pro-wrap')).flatMap((r) => decls(r.body)).filter(([p]) => p === 'padding');
  assert.equal(wrap.length, 1, 'base.css pads .pro-wrap once');
  assert.match(wrap[0]![1], ANY_LEFT);
  assert.match(wrap[0]![1], ANY_RIGHT);
  // What may still read an inset in Batch's sheets is laid on the screen, not in the page.
  const onScreen = ['pro-blocks-panel', 'fmt-pop'];
  const offenders = ['pro/pro.css', 'pro/factory-lenses.css'].flatMap((file) => rules(read(file))
    .filter((r) => (ANY_LEFT.test(r.body) || ANY_RIGHT.test(r.body)) && !onScreen.some((cls) => targets(r, cls)))
    .map((r) => where(file, r)));
  // History: the window's own padding carries the insets for its header, toolbar and body.
  for (const cls of ['app-history-header', 'app-history-toolbar', 'app-history-window-body']) {
    for (const r of rules(read('views/history.css')).filter((h) => targets(h, cls))) {
      if (ANY_LEFT.test(r.body) || ANY_RIGHT.test(r.body)) offenders.push(where('views/history.css', r));
    }
  }
  assert.deepEqual(offenders, [], 'These rows stand inside a container that already carries both insets:\n  ' + offenders.join('\n  '));
});

// ── The middle of the screen ─────────────────────────────────────────────────

test('a modal dialog stands between the side bars unless its own sheet says otherwise', () => {
  const rule = rules(read('styles/parts/base.css')).find((r) => r.selector === ':where(dialog:modal)');
  assert.ok(rule, 'base.css places every modal dialog, at no specificity so a dialog can still place itself');
  const d = Object.fromEntries(decls(rule.body));
  assert.equal(d.left, 'var(--safe-left)');
  assert.equal(d.right, 'var(--safe-right)');
  // The browser's own widest dialog, less the bars.
  assert.equal(d['max-width'], 'calc(100% - 6px - 2em - var(--safe-left) - var(--safe-right))');
});

test('a fixed box centred with a translate is centred between the bars', () => {
  // left: 50% is the middle of the screen, and the bar takes its width from one side only.
  const centred = /^(?:50%|50% auto)$/;
  const offenders = allSheets().flatMap((file) => rules(read(file)).filter((r) => {
    const d = decls(r.body);
    return d.some(([p, v]) => p === 'position' && v === 'fixed')
      && d.some(([p, v]) => /^(left|inset-inline|inset-inline-start)$/.test(p) && centred.test(v))
      && !d.some(([p, v]) => /^(transform|translate)$/.test(p) && /--side-clear-shift\b/.test(v));
  }).map((r) => where(file, r)))
    // Settings' store selection bar is still centred on the whole screen.
    .filter((o) => !/^styles\/parts\/profile\.css:\d+ \.store-selbar$/.test(o));
  assert.deepEqual(offenders, [], 'Add --side-clear-shift to the translate that centres the box:\n  ' + offenders.join('\n  '));
});

// ── The surfaces under guard ─────────────────────────────────────────────────

const CHROME_LEFT = /var\(\s*--chrome-inset-left\b/;
const CHROME_RIGHT = /var\(\s*--chrome-inset-right\b/;
const SAFE_LEFT = /var\(\s*--safe-left\b/;
const SAFE_RIGHT = /var\(\s*--safe-right\b/;
/** The width between the bars. */
const CLEAR_W = /var\(\s*--side-clear-w\b/;

/**
 * Each surface that is pinned to a side edge, the property that pins or pads
 * that edge, and the reference the value must carry. `need` lists more than one
 * pattern where one declaration covers both sides (a `padding` shorthand).
 *
 * `prop` is matched on every rule that styles the class itself and declares the
 * property, so a phone override that restates the offset is checked as well. A
 * rule that hands the element back to a parent's layout (`right: auto` inside
 * the phone top bar, which carries the insets itself) has no offset to check.
 */
const SIDE_SURFACES: Array<{ cls: string; file: string; prop: string; need: RegExp[]; why: string }> = [
  // The floating top row: the corner controls of every browse and tool view.
  { cls: 'profile-link',     file: 'styles/parts/components.css', prop: 'right', need: [CHROME_RIGHT], why: 'the profile pill' },
  { cls: 'gallery-topright', file: 'styles/parts/gallery.css',    prop: 'right', need: [CHROME_RIGHT], why: 'the top-right cluster' },
  { cls: 'stage-nav',        file: 'styles/parts/editor.css',     prop: 'right', need: [CHROME_RIGHT], why: 'the canvas zoom cluster' },
  { cls: 'chrome-topleft',   file: 'styles/parts/overrides.css',  prop: 'left',  need: [CHROME_LEFT],  why: 'the Home pill island' },
  { cls: 'home-full',        file: 'styles/parts/tool.css',       prop: 'left',  need: [CHROME_LEFT],  why: 'the tool view Home pill' },
  // The phone top bar is one fixed row holding both ends.
  { cls: 'gallery-topbar',   file: 'styles/parts/topbar.css',     prop: 'left',  need: [SAFE_LEFT],    why: 'the phone top bar' },
  { cls: 'gallery-topbar',   file: 'styles/parts/topbar.css',     prop: 'right', need: [SAFE_RIGHT],   why: 'the phone top bar' },
  // Bars that reach the screen edge and pad their controls in.
  { cls: 'gallery-footer',   file: 'styles/parts/gallery.css',    prop: 'padding-left',  need: [SAFE_LEFT],  why: 'the bottom bar' },
  { cls: 'gallery-footer',   file: 'styles/parts/gallery.css',    prop: 'padding-right', need: [SAFE_RIGHT], why: 'the bottom bar' },
  { cls: 'design-topbar',    file: 'styles/parts/design-topbar.css', prop: 'padding-left',  need: [SAFE_LEFT],  why: "Design's top bar" },
  { cls: 'design-topbar',    file: 'styles/parts/design-topbar.css', prop: 'padding-right', need: [SAFE_RIGHT], why: "Design's top bar" },
  { cls: 'design-phone-panel', file: 'styles/parts/design-inspector.css', prop: 'padding-left',  need: [SAFE_LEFT],  why: "Design's phone panel" },
  { cls: 'design-phone-panel', file: 'styles/parts/design-inspector.css', prop: 'padding-right', need: [SAFE_RIGHT], why: "Design's phone panel" },
  // Cards and toasts that stand in a right corner.
  { cls: 'welcome-hero',     file: 'styles/parts/welcome-hero.css', prop: 'inset-inline-end', need: [SAFE_RIGHT], why: 'the welcome card' },
  { cls: 'welcome-hero',     file: 'styles/parts/welcome-hero.css', prop: 'inset-inline', need: [SAFE_LEFT, SAFE_RIGHT], why: 'the welcome card on a phone' },
  { cls: 'job-toast',        file: 'styles/parts/job-toast.css',  prop: 'right', need: [SAFE_RIGHT], why: 'the job toast' },
  { cls: 'beam-toast',       file: 'components/beam-toast.css',   prop: 'right', need: [SAFE_RIGHT], why: 'the beam toast' },
  { cls: 'userimg-lightbox-close', file: 'styles/parts/storage.css', prop: 'right', need: [SAFE_RIGHT], why: "the lightbox's close button" },
  // Columns of controls on the right edge: the surface reaches the edge, the column stands in.
  { cls: 'tr-panel',         file: 'styles/parts/transcript.css', prop: 'padding-right', need: [SAFE_RIGHT], why: 'the transcript panel' },
  { cls: 'pro-blocks-panel', file: 'pro/pro.css',                 prop: 'padding-right', need: [SAFE_RIGHT], why: "Batch's blocks panel" },
  { cls: 'revision-history-mobile', file: 'components/history-panel.css', prop: 'padding-right', need: [SAFE_RIGHT], why: 'the History sheet' },
  { cls: 'app-history-detail', file: 'views/history.css',         prop: 'padding-right', need: [SAFE_RIGHT], why: "History's detail sheet" },
  // The template chooser on a wide screen (the phone rule is checked below).
  { cls: 'asset-picker-panel', file: 'styles/picker.css', prop: 'left',  need: [SAFE_LEFT],  why: 'the asset picker' },
  { cls: 'asset-picker-panel', file: 'styles/picker.css', prop: 'right', need: [SAFE_RIGHT], why: 'the asset picker' },
  { cls: 'asset-picker-panel', file: 'styles/picker.css', prop: 'padding-left',  need: [SAFE_LEFT],  why: 'the asset picker on a phone' },
  { cls: 'asset-picker-panel', file: 'styles/picker.css', prop: 'padding-right', need: [SAFE_RIGHT], why: 'the asset picker on a phone' },
  { cls: 'tmpl-chooser-panel', file: 'styles/template-chooser.css', prop: 'left',  need: [SAFE_LEFT],  why: 'the template chooser' },
  { cls: 'tmpl-chooser-panel', file: 'styles/template-chooser.css', prop: 'right', need: [SAFE_RIGHT], why: 'the template chooser' },
  // The views the shared page rule leaves out: each places its own columns.
  { cls: 'gallery',  file: 'styles/parts/native-view-tabs.css', prop: 'margin-left',  need: [SAFE_LEFT],  why: "the gallery's cards" },
  { cls: 'gallery',  file: 'styles/parts/native-view-tabs.css', prop: 'margin-right', need: [SAFE_RIGHT], why: "the gallery's cards" },
  { cls: 'catalog',  file: 'styles/parts/native-view-tabs.css', prop: 'margin-left',  need: [SAFE_LEFT],  why: "the catalog's cards" },
  { cls: 'catalog',  file: 'styles/parts/native-view-tabs.css', prop: 'margin-right', need: [SAFE_RIGHT], why: "the catalog's cards" },
  { cls: 'projects', file: 'styles/parts/native-view-tabs.css', prop: 'margin-left',  need: [SAFE_LEFT],  why: 'the Projects cards' },
  { cls: 'projects', file: 'styles/parts/native-view-tabs.css', prop: 'margin-right', need: [SAFE_RIGHT], why: 'the Projects cards' },
  { cls: 'docs-reader-grid', file: 'styles/parts/docs.css', prop: 'padding-left',  need: [SAFE_LEFT],  why: 'the documentation page' },
  { cls: 'docs-reader-grid', file: 'styles/parts/docs.css', prop: 'padding-right', need: [SAFE_RIGHT], why: 'the documentation page' },
  { cls: 'docs-sitemap-slot', file: 'styles/parts/docs.css', prop: 'padding-left',  need: [SAFE_LEFT],  why: 'the documentation site map' },
  { cls: 'docs-sitemap-slot', file: 'styles/parts/docs.css', prop: 'padding-right', need: [SAFE_RIGHT], why: 'the documentation site map' },
  // Sheets that reach both edges and pad their controls in.
  { cls: 'fmt-pop',        file: 'styles/parts/export-format-picker.css', prop: 'inset', need: [SAFE_LEFT, SAFE_RIGHT], why: 'the export format sheet' },
  { cls: 'filter-popover', file: 'styles/parts/gallery.css', prop: 'padding-left',  need: [SAFE_LEFT],  why: 'the filter sheet' },
  { cls: 'filter-popover', file: 'styles/parts/gallery.css', prop: 'padding-right', need: [SAFE_RIGHT], why: 'the filter sheet' },
  { cls: 'ds-room-nav',    file: 'styles/parts/start-bar.css', prop: 'padding', need: [SAFE_LEFT, SAFE_RIGHT], why: "Design System Setup's room bar" },
  { cls: 'tl-panel',       file: 'styles/parts/editor.css', prop: 'padding-left',  need: [SAFE_LEFT],  why: "Design's timeline" },
  { cls: 'tl-panel',       file: 'styles/parts/editor.css', prop: 'padding-right', need: [SAFE_RIGHT], why: "Design's timeline" },
  { cls: 'ctx-sheet-host', file: 'styles/parts/folders.css', prop: 'padding', need: [SAFE_LEFT, SAFE_RIGHT], why: 'the long-press menu sheet' },
  { cls: 'tr-panel',         file: 'styles/parts/transcript.css', prop: 'padding-left', need: [SAFE_LEFT], why: 'the transcript panel at full width' },
  { cls: 'pro-blocks-panel', file: 'pro/pro.css',                 prop: 'padding-left', need: [SAFE_LEFT], why: "Batch's blocks panel at full width" },
  // Dialogs and corner cards that state a width of their own, so the base rule's cap is not theirs.
  { cls: 'modal',               file: 'styles/parts/dialogs.css', prop: 'width', need: [CLEAR_W], why: 'the shared dialog' },
  { cls: 'notification-center', file: 'components/notification-center.css', prop: 'width', need: [CLEAR_W], why: 'the notification list' },
  { cls: 'learning-entry',      file: 'lib/learning-entry.css', prop: 'width', need: [CLEAR_W], why: 'the course chooser' },
  { cls: 'pro-preview-dialog',  file: 'pro/pro.css', prop: 'max-width', need: [CLEAR_W], why: "Batch's row preview" },
  { cls: 'background-delivery', file: 'lib/download-recovery.css', prop: 'width', need: [CLEAR_W], why: 'the background download card' },
  { cls: 'brand-refresh-note',  file: 'lib/design-system/brand-refresh.css', prop: 'max-width', need: [CLEAR_W], why: 'the design system update card' },
  { cls: 'toast',               file: 'styles/parts/tool-chrome.css', prop: 'max-width', need: [CLEAR_W], why: 'the toast' },
];

test('every side-pinned surface carries its own side inset', () => {
  for (const s of SIDE_SURFACES) {
    const hits = rules(read(s.file)).filter((r) => targets(r, s.cls)).flatMap((r) =>
      decls(r.body).filter(([p]) => p === s.prop).map(([, v]) => ({ r, v })));
    // A rule that returns the element to its parent's flow carries no offset to check.
    const placed = hits.filter(({ v }) => !/^(auto|0|0px|unset|initial)(\s*!important)?$/.test(v));
    assert.ok(placed.length > 0, `${s.file}: .${s.cls} no longer declares ${s.prop}; move this entry with the rule (${s.why})`);
    for (const { r, v } of placed) {
      for (const need of s.need) {
        assert.match(v, need, `${where(s.file, r)} { ${s.prop}: ${v} } must reference ${need.source} (${s.why})`);
      }
    }
  }
});

test('a dialog states the width between the bars, never a share of the whole screen', () => {
  // A dialog that caps itself in vw keeps the screen's width where a bar has taken some,
  // and the browser then lets the overflow run under the bar. These are the shared shell and
  // the dialogs that lift the base rule's cap with a max-width of their own.
  const offenders: string[] = [];
  for (const [file, cls] of [
    ['styles/parts/dialogs.css', 'modal'], ['styles/parts/dialogs.css', 'save-dialog'], ['styles/parts/dialogs.css', 'tool-guide-dialog'],
    ['components/compare.css', 'compare-modal'], ['components/history-panel.css', 'revision-history-compare-modal'],
    ['components/notification-center.css', 'notification-center'], ['components/asset-format-viewer.css', 'cat-details'],
    ['lib/learning-entry.css', 'learning-entry'], ['lib/learning-entry.css', 'learning-export'],
    ['pro/pro.css', 'repeat-review'], ['styles/parts/storage.css', 'userimg-lightbox'], ['styles/parts/timeline.css', 'tl-mix-preview'],
  ] as const) {
    const hits = rules(read(file)).filter((r) => targets(r, cls));
    assert.ok(hits.length > 0, `${file} no longer styles .${cls}`);
    for (const r of hits) {
      for (const [prop, value] of decls(r.body)) {
        if (/^(max-)?(width|inline-size)$/.test(prop) && /\d(vw|dvw|svw)\b/.test(value) && !CLEAR_W.test(value)) {
          offenders.push(`${where(file, r)} { ${prop}: ${value} }`);
        }
      }
    }
  }
  assert.deepEqual(offenders, [], 'Write the width with --side-clear-w:\n  ' + offenders.join('\n  '));
});

test('the phone sheets keep their controls beside the bar on each side', () => {
  const phone = (r: Rule): boolean => r.at.some((a) => /max-width:\s*640px/.test(a));
  const phoneDecls = (file: string, cls: string, prop: RegExp): string =>
    rules(read(file)).filter((r) => phone(r) && targets(r, cls))
      .flatMap((r) => decls(r.body)).filter(([p]) => prop.test(p)).map(([, v]) => v).join(' ');
  // The tool view's controls sheet hangs from the top edge at the full width. The
  // sheet reaches both edges; everything in the sheet is a control, so the column stands in.
  const sheet = phoneDecls('styles/parts/tool.css', 'sidebar', /^padding-(left|right)$/);
  assert.match(sheet, SAFE_LEFT, 'the phone .sidebar pads in by --safe-left');
  assert.match(sheet, SAFE_RIGHT, 'the phone .sidebar pads in by --safe-right');
  // The template chooser is a modal panel, so the whole panel stands beside the bar.
  const panel = phoneDecls('styles/template-chooser.css', 'tmpl-chooser-panel', /^inset$/);
  assert.match(panel, SAFE_LEFT, 'the phone .tmpl-chooser-panel is inset by --safe-left');
  assert.match(panel, SAFE_RIGHT, 'the phone .tmpl-chooser-panel is inset by --safe-right');
  // The export sheet rises from the bottom edge at the full width.
  const body = phoneDecls('styles/parts/tool.css', 'export-popup-body', /^padding$/);
  assert.match(body, SAFE_LEFT, 'the phone .export-popup-body pads in by --safe-left');
  assert.match(body, SAFE_RIGHT, 'the phone .export-popup-body pads in by --safe-right');
  // The History window fills the phone's screen, so its padding holds the whole page in.
  const history = phoneDecls('views/history.css', 'app-history--window', /^padding$/);
  assert.match(history, SAFE_LEFT, 'the phone .app-history--window pads in by --safe-left');
  assert.match(history, SAFE_RIGHT, 'the phone .app-history--window pads in by --safe-right');
});

test("Design's upright rail keeps the screen edge", () => {
  // The rail starts below the status column a device holds at the top of a side,
  // so the rail is deliberately not inset: an inset left a dead strip beside the
  // rail and put the rail over the artwork.
  const dock = rules(read('styles/parts/split.css')).filter((r) => targets(r, 'fc-toolbar-dock'));
  const offsets = dock.flatMap((r) => decls(r.body)).filter(([p, v]) => (p === 'left' || p === 'right') && /--sp-4/.test(v)).map(([, v]) => v);
  assert.ok(offsets.length >= 2, 'split.css pins the upright rail on each side');
  for (const v of offsets) assert.doesNotMatch(v, /--safe-(left|right)/, `the rail's offset "${v}" stays at the edge`);
});
