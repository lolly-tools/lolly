// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 384, section 6 "Exports": the interface's room never reaches an export.
 *
 * A design system may say how the app itself looks: a room (`color.chrome.*`, the
 * interface accent included), a depth (`lolly.ui.depth`), an opening mode
 * (`lolly.ui.mode`), button corners (`lolly.ui.radius.*`) and the interface corner
 * (`shape.radius`). Those leaves dress the app around the work. A tool drawn under
 * the design system reads its colours and type, so its export must carry equal
 * bytes whatever those leaves say.
 *
 * For each invented design system in `tests/fixtures/interface-rooms/`, shipped
 * community tools that read brand colours are rendered browser-free through the MCP
 * `render()` (the CLI's bridge, the same one `lolly run` uses) three times:
 *   - with the fixture as written,
 *   - with every interface-only leaf stripped,
 *   - with a loud room added to the stripped copy (every chrome slot, an accent, flat
 *     depth, dark opening mode, square buttons and corners),
 * and the three files must be equal. Each variant is the active terminal design
 * system in its own state directory under the same label, so the design system
 * record an export carries holds the same label in all three.
 *
 * The static half: no rule under `shells/web/src/styles` that sets the room's
 * `--background`, `--foreground` or `--primary` targets the render canvas or an
 * export stage, the one canvas boundary rule puts the base ink back, and
 * `CHROME_SLOTS` never sets `--foreground-canvas`.
 *
 * Run with: node --import ./tests/css-stub.mjs --test tests/interface-room-export.test.ts
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { modeAxis, readTokenAxes } from '../engine/src/token-axes.ts';
import { CHROME_SLOTS } from '../shells/web/src/lib/brand-chrome.ts';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

const REPO = fileURLToPath(new URL('..', import.meta.url));
const FIXTURES = join(REPO, 'tests', 'fixtures', 'interface-rooms');
const STYLES = join(REPO, 'shells', 'web', 'src', 'styles');

const root = await mkdtemp(join(tmpdir(), 'lolly-interface-room-export-'));
after(() => rm(root, { recursive: true, force: true }));

// Browser-free only: no web build to reach, no browser tier to fall back to.
process.env.LOLLY_WEB_DIST = join(root, 'no-such-dist');
delete process.env.LOLLY_WEB_BASE;
delete process.env.LOLLY_TUI_DIR;

const { createNodeDesignSystem } = await import('../packages/node-shell/src/design-systems.ts');
const { render } = await import('../services/mcp/src/render.ts');

// ── The interface-only leaves ────────────────────────────────────────────────

/** Paths, from a token set's root, that only the app's own interface reads. */
const INTERFACE_ONLY: ReadonlyArray<readonly string[]> = [
  ['color', 'chrome'],
  ['lolly', 'ui', 'depth'],
  ['lolly', 'ui', 'mode'],
  ['lolly', 'ui', 'radius'],
  ['shape', 'radius'],
];

/** The token sets of a document: its top-level groups that are not `$` keys. */
function tokenSets(doc: Rec): Array<[string, Rec]> {
  return Object.entries(doc).filter((entry): entry is [string, Rec] => !entry[0].startsWith('$') && isRec(entry[1]));
}

/** A copy with every interface-only leaf gone, emptied groups with them, and what went. */
function stripInterface(doc: Rec): { doc: Rec; removed: string[] } {
  const out = structuredClone(doc);
  const removed: string[] = [];
  for (const [set, scope] of tokenSets(out)) {
    for (const path of INTERFACE_ONLY) {
      const chain: Rec[] = [scope];
      for (const key of path.slice(0, -1)) {
        const next = chain.at(-1)![key];
        if (!isRec(next)) break;
        chain.push(next);
      }
      if (chain.length !== path.length) continue;
      const leaf = path.at(-1)!;
      if (!(leaf in chain.at(-1)!)) continue;
      delete chain.at(-1)![leaf];
      removed.push(`${set}.${path.join('.')}`);
      // A group left with nothing but `$` keys goes too.
      for (let i = chain.length - 1; i > 0; i--) {
        if (Object.keys(chain[i]!).some(key => !key.startsWith('$'))) break;
        delete chain[i - 1]![path[i - 1]!];
      }
    }
  }
  return { doc: out, removed };
}

/** Every token path in a document, set name first. */
function tokenPaths(node: unknown, prefix: string[] = [], out: string[] = []): string[] {
  if (!isRec(node)) return out;
  if ('$value' in node) { out.push(prefix.join('.')); return out; }
  for (const [key, value] of Object.entries(node)) if (!key.startsWith('$')) tokenPaths(value, [...prefix, key], out);
  return out;
}

const interfaceOnly = (path: string): boolean =>
  INTERFACE_ONLY.some(leaf => (`.${path}.`).includes(`.${leaf.join('.')}.`));

/** The stripped copy with a loud room, accent and manner added. */
function withLoudRoom(bare: Rec): Rec {
  const out = structuredClone(bare);
  const colour = (value: string) => ({ $type: 'color', $value: value });
  for (const [name, scope] of tokenSets(out)) {
    if (name === 'base') {
      if (!isRec(scope.lolly)) scope.lolly = {};
      const lolly = scope.lolly as Rec;
      lolly.ui = { ...(isRec(lolly.ui) ? lolly.ui : {}),
        depth: { $type: 'string', $value: 'flat' },
        mode: { $type: 'string', $value: 'dark' },
        radius: { pill: { $type: 'dimension', $value: '0px' }, control: { $type: 'dimension', $value: { value: 2, unit: 'px' } } },
      };
      if (!isRec(scope.shape)) scope.shape = {};
      const shape = scope.shape as Rec;
      shape.radius = { $type: 'dimension', $value: '0px' };
      continue;
    }
    if (!isRec(scope.color)) scope.color = {};
    const color = scope.color as Rec;
    color.chrome = {
      page: colour('#203040'), raised: colour('#2a3b4c'), overlay: colour('#2a3b4c'), muted: colour('#304254'),
      hover: colour('#38495b'), edge: colour('#4a5c6e'), ink: colour('#f0e0d0'), 'muted-ink': colour('#c8b8a8'),
      accent: colour('#ff00aa'),
    };
  }
  return out;
}

// ── The fixtures ─────────────────────────────────────────────────────────────

const SLUGS = readdirSync(FIXTURES).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)).sort();
const fixture = (slug: string): Rec => JSON.parse(readFileSync(join(FIXTURES, `${slug}.json`), 'utf8')) as Rec;

test('the four invented design systems are there, and each states an interface-only leaf', () => {
  assert.deepEqual(SLUGS, ['bright-lead', 'dark-first', 'square-flat', 'warm-paper']);
  for (const slug of SLUGS) {
    const doc = fixture(slug);
    const { doc: bare, removed } = stripInterface(doc);
    assert.ok(removed.length > 0, `${slug} states no interface-only leaf, so stripping proves nothing`);
    assert.deepEqual(tokenPaths(bare).filter(interfaceOnly), [], `${slug}: the strip leaves no interface-only leaf behind`);
    assert.ok(tokenPaths(bare).some(path => path.includes('color.semantic.primary')), `${slug}: the brand's colours stay`);
    const loud = tokenPaths(withLoudRoom(bare)).filter(interfaceOnly);
    assert.ok(loud.some(path => path.includes('color.chrome.accent')) && loud.some(path => path.endsWith('lolly.ui.mode')),
      `${slug}: the loud room carries an accent and an opening mode`);
  }
});

// ── Rendering ────────────────────────────────────────────────────────────────

type Variant = 'as-written' | 'stripped' | 'loud-room' | 'control';
/** The variants that must match the export as written. */
const VARIANTS: readonly Variant[] = ['as-written', 'stripped', 'loud-room'];

/**
 * The control: the stripped copy with the brand's own primary, text and surface
 * moved, under the same label. Its export must differ, which proves each variant
 * really was the design system the render read.
 */
function withMovedBrand(bare: Rec): Rec {
  const out = structuredClone(bare);
  for (const [name, scope] of tokenSets(out)) {
    if (name === 'base') continue;
    const semantic = (scope.color as Rec | undefined)?.semantic;
    if (!isRec(semantic)) continue;
    semantic.primary = { $value: '#00a050' };
    semantic.text = { $value: '#102a60' };
    semantic.surface = { $value: '#fdfde8' };
  }
  return out;
}

/** One case: a shipped community tool that reads brand colours, a query and a format. */
interface Case { tool: string; query: string; format: 'svg' | 'png'; reads: string }
const CASES: readonly Case[] = [
  // Seeds its palette from the semantic primary and surface.
  { tool: 'color-palette', query: '', format: 'svg', reads: 'the primary and the surface' },
  // Draws modules in the semantic text on the semantic surface.
  { tool: 'qr-code', query: 'url=https://lolly.tools', format: 'svg', reads: 'the text and the surface' },
  // The same drawing through resvg, admitted by community/qr-code/browser-free.json.
  { tool: 'qr-code', query: 'url=https://lolly.tools', format: 'png', reads: 'the text and the surface' },
];

let stateSeq = 0;
/** Make `doc` the active terminal design system, alone in a fresh state directory. */
async function install(label: string, doc: Rec): Promise<void> {
  process.env.LOLLY_STATE_DIR = join(root, `state-${stateSeq++}`);
  await createNodeDesignSystem({ label, tokens: doc });
}

/** The query that picks one look of a document, or none for its canonical look. */
function lookQuery(doc: Rec, look: string): string {
  const mode = modeAxis(readTokenAxes(doc).axes);
  assert.ok(mode, 'the fixture has a light and dark mode axis');
  if (look === mode.canonical) return '';
  return `_themes=${encodeURIComponent(JSON.stringify({ [mode.group]: look }))}`;
}

const joinQuery = (...parts: string[]): string => parts.filter(Boolean).join('&');
const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => Buffer.from(a).equals(Buffer.from(b));

/** Every file, keyed `<slug> <tool> <format> <look>`, for each variant. */
const files = new Map<string, Record<Variant, Uint8Array>>();

for (const slug of SLUGS) {
  test(`${slug}: an export is the same bytes with or without the interface's leaves`, async (t) => {
    const asWritten = fixture(slug);
    const bare = stripInterface(asWritten).doc;
    const docs: Record<Variant, Rec> = { 'as-written': asWritten, stripped: bare, 'loud-room': withLoudRoom(bare), control: withMovedBrand(bare) };
    const looks = modeAxis(readTokenAxes(asWritten).axes)!.options.map(option => option.id);
    assert.deepEqual(looks, ['light', 'dark']);

    const out = new Map<string, Partial<Record<Variant, Uint8Array>>>();
    for (const variant of [...VARIANTS, 'control'] as const) {
      await install(slug, docs[variant]);
      for (const c of CASES) for (const look of looks) {
        const result = await render(c.tool, joinQuery(c.query, lookQuery(asWritten, look)), { format: c.format, noBrowser: true });
        assert.ok(result.tier.startsWith('A'), `${c.tool} ${c.format} rendered without a browser (tier ${result.tier})`);
        const key = `${slug} ${c.tool} ${c.format} ${look}`;
        out.set(key, { ...out.get(key), [variant]: result.bytes });
      }
    }

    for (const [key, byVariant] of out) {
      await t.test(key, () => {
        const base = byVariant['as-written']!;
        assert.ok(base.length > 0, 'the export has bytes');
        for (const variant of VARIANTS) {
          assert.ok(sameBytes(byVariant[variant]!, base), `${key}: the ${variant} export differs from the export as written`);
        }
        assert.ok(!sameBytes(byVariant.control!, base), `${key}: moving the brand's own colours left the export unchanged, so the render did not read the variant installed`);
        files.set(key, byVariant as Record<Variant, Uint8Array>);
      });
    }
  });
}

test('color-palette png: skipped, the PNG needs the browser render tier (no browser-free.json admits the tool)', { skip: 'color-palette has no browser-free PNG route; its SVG is compared above' }, () => {});

test('the tools read the brand: each fixture draws its own file, and each look its own', () => {
  for (const c of CASES) for (const look of ['light', 'dark']) {
    const seen = new Map<string, string>();
    for (const slug of SLUGS) {
      const bytes = files.get(`${slug} ${c.tool} ${c.format} ${look}`)?.['as-written'];
      assert.ok(bytes, `${slug} ${c.tool} ${c.format} ${look} was rendered`);
      const digest = Buffer.from(bytes).toString('base64');
      assert.equal(seen.get(digest), undefined, `${c.tool} ${c.format} ${look} draws ${slug} the same as ${seen.get(digest)}, so it does not read ${c.reads}`);
      seen.set(digest, slug);
    }
  }
  for (const slug of SLUGS) {
    const light = files.get(`${slug} qr-code svg light`)!['as-written'];
    const dark = files.get(`${slug} qr-code svg dark`)!['as-written'];
    assert.ok(!sameBytes(light, dark), `${slug}: the dark look draws in its own colours`);
  }
});

// ── The stylesheets ──────────────────────────────────────────────────────────

/**
 * The live render canvas and the offscreen stages exports are drawn from, matching
 * the list in shells/web/src/lib/a11y-prefs-contract.test.ts.
 */
const PROTECTED = ['.tool-canvas', '#tool-canvas', '#tool-canvas-outer', '#tool-content', '.pro-export-canvas', '.me-canvas', '.me-scale'] as const;
/** The room's colours, as the stylesheets spell their custom properties. */
const ROOM_PROPS = new Set(['--background', '--foreground', '--primary']);

interface Rule { rel: string; selector: string; body: string; line: number }

/** Comments blanked, newlines kept so a line number stays true. */
const decomment = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));

function cssFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) cssFiles(path, out);
    else if (entry.name.endsWith('.css')) out.push(path);
  }
  return out;
}

/** Every innermost `selector { ... }` of a sheet. The sheets are hand-written and use no nesting. */
function rules(rel: string, css: string): Rule[] {
  const out: Rule[] = [];
  let prelude = '';
  let line = 1;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]!;
    if (ch === '\n') line++;
    if (ch === '{') {
      const head = prelude.trim();
      prelude = '';
      if (head.startsWith('@')) continue;
      let body = '';
      let depth = 1;
      for (i++; i < css.length; i++) {
        if (css[i] === '{') depth++;
        else if (css[i] === '}' && --depth === 0) break;
        if (css[i] === '\n') line++;
        body += css[i];
      }
      out.push({ rel, selector: head.replace(/\s+/g, ' '), body, line });
      continue;
    }
    if (ch === '}' || ch === ';') { prelude = ''; continue; }
    prelude += ch;
  }
  return out;
}

const decls = (body: string): Array<[string, string]> => body.split(';').flatMap((chunk) => {
  const m = /^\s*([-\w]+)\s*:\s*([\s\S]*)$/.exec(chunk);
  return m ? [[m[1]!, m[2]!.trim()] as [string, string]] : [];
});

/** A selector list split on its top-level commas. */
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
  return out.map(arm => arm.trim()).filter(Boolean);
}

/** A selector with every `:not(...)` removed: a surface named there is kept out, not targeted. */
function stripNot(selector: string): string {
  let out = '';
  for (let i = 0; i < selector.length; i++) {
    if (selector.startsWith(':not(', i)) {
      let depth = 0;
      let j = i + 4;
      for (; j < selector.length; j++) {
        if (selector[j] === '(') depth++;
        else if (selector[j] === ')' && --depth === 0) break;
      }
      i = j;
      continue;
    }
    out += selector[i];
  }
  return out;
}

const protectedIn = (fragment: string): string | undefined =>
  PROTECTED.find(name => new RegExp(`${name.replace(/[.#]/g, '\\$&')}(?![-\\w])`).test(fragment));

/** The canvas boundary: it sets only the ink, and only from a `--*-canvas` base token. */
const CANVAS_VALUE = /^(?:var\(\s*--[-\w]+-canvas\s*\)|hsl\(\s*var\(\s*--[-\w]+-canvas\s*\)\s*\))$/;
const isBaseRestore = (rule: Rule): boolean => {
  const d = decls(rule.body);
  return d.length > 0 && d.every(([prop, value]) => (prop === '--foreground' || prop === 'color') && CANVAS_VALUE.test(value));
};

const ALL_RULES = cssFiles(STYLES).flatMap(path =>
  rules(relative(STYLES, path).split(sep).join('/'), decomment(readFileSync(path, 'utf8'))));

test('no stylesheet rule that sets the room\'s colours targets the render canvas or an export stage', () => {
  const setters = ALL_RULES.filter(rule => decls(rule.body).some(([prop]) => ROOM_PROPS.has(prop)));
  // Non-vacuity: the light, dark and brand theme blocks set all three.
  assert.ok(setters.length >= 3, `only ${setters.length} rules set ${[...ROOM_PROPS].join(', ')}: the scan has lost the sheets`);
  for (const rule of setters) {
    if (isBaseRestore(rule)) continue;
    for (const arm of arms(rule.selector)) {
      const hit = protectedIn(stripNot(arm));
      assert.equal(hit, undefined, `styles/${rule.rel}:${rule.line}: "${arm}" sets the room's colours on ${hit}, ` +
        'where an export is drawn. A rule that holds the canvas may only put the base ink back from a --*-canvas token');
    }
  }
});

test('one canvas boundary rule puts the base ink back on every surface an export is drawn from', () => {
  const restores = ALL_RULES.filter(rule => protectedIn(stripNot(rule.selector)) && isBaseRestore(rule));
  assert.equal(restores.length, 1, `expected one canvas boundary rule, found ${restores.length}`);
  const rule = restores[0]!;
  assert.equal(rule.rel, 'parts/a11y.css', 'the boundary sits in the last layer, so no chrome sheet can undo the restore');
  assert.ok(decls(rule.body).some(([prop, value]) => prop === '--foreground' && /--foreground-canvas/.test(value)),
    'the token itself is put back, for a tool that reads hsl(var(--foreground))');
  for (const surface of PROTECTED) {
    if (surface === '#tool-canvas' || surface === '#tool-canvas-outer') continue;
    assert.ok(new RegExp(`${surface.replace(/[.#]/g, '\\$&')}(?![-\\w])`).test(rule.selector),
      `styles/${rule.rel}:${rule.line}: the canvas boundary does not hold ${surface}`);
  }
});

test('a room never sets --foreground-canvas: no chrome slot names a canvas token', () => {
  const names = CHROME_SLOTS.flatMap(slot => slot.names);
  assert.ok(names.includes('--background') && names.includes('--foreground'), 'the slots are read: the page and the ink are among them');
  assert.ok(!names.includes('--foreground-canvas'), 'CHROME_SLOTS sets --foreground-canvas, so a room would reach the canvas ink');
  assert.deepEqual(names.filter(name => name.endsWith('-canvas')), [], 'no chrome slot sets a --*-canvas base token');
});
