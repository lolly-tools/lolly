// SPDX-License-Identifier: MPL-2.0
/**
 * The pre-paint chrome mirror in index.html, run for real.
 *
 * brand-vars.ts's applyChromeBrandVars writes the exact text of the chrome sheet it
 * paints to localStorage['brand-chrome']; index.html's theme script restores that
 * text before the first paint, after checking every line of the text. This suite takes
 * the theme script out of index.html (from the "Apply saved theme" comment to its
 * closing tag), runs it in node:vm against a small fake document and storage and
 * holds three things:
 *
 *   1. every sheet chromeBrandCss emits for the fixtures below is restored exactly,
 *      which shows the script's selector list is complete, and the list carries no
 *      selector chromeBrandCss cannot emit;
 *   2. a tampered mirror (url(), an @rule, an unknown selector, a value carrying `;`
 *      or `}`, a value that is not a colour, an oversized text) restores nothing,
 *      and neither does a mirror while "Interface follows the design system" is off;
 *   3. the restores before and after it (fonts, radius, spacing, the a11y attributes)
 *      still run when the chrome mirror is corrupt, and the address bar colour takes
 *      the pack's page for the active theme.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/chrome-prepaint-contract.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createTokenSet } from '../../../../engine/src/tokens.ts';
import { CHROME_SEL, CHROME_CACHE_KEY, CHROME_CACHE_MAX, UNSAVED_SEL, apcaLcAbs, chromeBrandCss, hexToHslTriple, tokenValueToHex } from '../brand-vars.ts';
import { deriveChrome, resolvePackChrome, type PackChrome } from './brand-chrome.ts';

const HTML = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const THEME_SCRIPT = (() => {
  const at = HTML.indexOf('Apply saved theme');
  assert.ok(at > 0, 'index.html still carries the theme flash guard');
  const open = HTML.indexOf('<script>', at);
  return HTML.slice(open + '<script>'.length, HTML.indexOf('</script>', open));
})();

interface FakeEl { tagName: string; id: string; textContent: string }
interface Run {
  inserted: Array<{ el: FakeEl; ref: unknown }>;
  props: Map<string, string>;
  dataset: Record<string, string>;
  attrs: Map<string, string>;
  meta: { content: string };
}

/** Run the theme script with `storage` as localStorage, on an OS in dark mode with `osDark`. */
function run(
  storage: Record<string, string | undefined>,
  opts: { osDark?: boolean; mobile?: boolean; capable?: 'mac' | 'ios'; macTitlebar?: boolean } = {},
): Run {
  const store = new Map(Object.entries(storage).filter((e): e is [string, string] => e[1] !== undefined));
  const props = new Map<string, string>();
  const dataset: Record<string, string> = { theme: 'light' }; // index.html ships data-theme="light"
  const inserted: Run['inserted'] = [];
  const attrs = new Map<string, string>();
  if (opts.macTitlebar) {
    dataset.nativeTitlebar = 'mac';
    attrs.set('data-native-titlebar', 'mac');
  }
  if (opts.capable) {
    dataset.liquidGlassCapable = opts.capable;
    dataset.nativeViewTabs = opts.capable;
    dataset.appleGlass = '1';
    attrs.set('data-liquid-glass-capable', opts.capable);
    attrs.set('data-native-view-tabs', opts.capable);
    attrs.set('data-apple-glass', '1');
  }
  const html = {
    dataset,
    lang: 'en',
    dir: 'ltr',
    style: { setProperty: (name: string, value: string) => { props.set(name, value); } },
    setAttribute: (name: string, value: string) => { attrs.set(name, value); },
    removeAttribute: (name: string) => { attrs.delete(name); },
    insertBefore: (el: FakeEl, ref: unknown) => { inserted.push({ el, ref }); return el; },
  };
  const head = { parentNode: html, nextSibling: null };
  const meta = { content: '#033633' };
  const document = {
    documentElement: html,
    head,
    getElementById: () => null,
    createElement: (tag: string): FakeEl => ({ tagName: tag.toUpperCase(), id: '', textContent: '' }),
    querySelector: (sel: string) => sel === 'meta[name="lolly-device-appearance"]' ? (opts.mobile ? {} : null)
      : (sel === 'meta[name="theme-color"]' ? meta : null),
  };
  const localStorage = { getItem: (key: string) => store.get(key) ?? null };
  runInNewContext(THEME_SCRIPT, {
    document, localStorage, matchMedia: (q: string) => ({ matches: !!opts.osDark && q.includes('dark') }), location: { hash: '', search: '' }, URLSearchParams,
  });
  return { inserted, props, dataset, attrs, meta };
}

/** The restored sheet's text, or null when nothing was restored. */
function restored(r: Run): string | null {
  assert.ok(r.inserted.length <= 1, 'at most one chrome sheet');
  const one = r.inserted[0];
  if (!one) return null;
  assert.equal(one.el.tagName, 'STYLE');
  assert.equal(one.el.id, 'brand-chrome-vars', 'the runtime finds and reuses the same element');
  assert.equal(one.ref, null, 'inserted straight after <head>, before anything the parser adds later');
  return one.el.textContent;
}

// ── Fixtures ─────────────────────────────────────────────────────────────────

const SUSE = [{ primary: '#0c322c', onPrimary: '#f7f7f5' }, { primary: '#30ba78', onPrimary: '#08211d' }] as const;
const START = [{ primary: '#1d1d1d', onPrimary: '#ffffff' }, { primary: '#ffffff', onPrimary: '#1d1d1d' }] as const;
const VIOLET = [{ primary: '#6d28d9', onPrimary: '#ffffff' }, { primary: '#a678ff', onPrimary: '#000000' }] as const;

const NEWSPRINT: PackChrome = {
  light: deriveChrome('light', { page: '#fcfaf6', raised: '#fefdfa', overlay: '#ffffff', muted: '#f3f0e9', hover: '#eeebe4', edge: '#dbd7cf', ink: '#171612', 'muted-ink': '#5e5b53' })!,
  dark: deriveChrome('dark', { page: '#171612', raised: '#201e1a', overlay: '#201e1a', muted: '#282621', hover: '#32302b', edge: '#403d36', ink: '#eae8e2', 'muted-ink': '#c1bdb5' })!,
  unsaved: {},
  issues: [],
};
const VIOLET_CHROME: PackChrome = {
  brand: deriveChrome('brand', { page: '#241c38', raised: '#2e2545', overlay: '#2e2545', muted: '#3a3052', hover: '#433a5c' })!,
  unsaved: { brand: '#f0b23e' },
  issues: [],
};

/** An interface accent of its own in each theme over Lolly Start's primaries
 *  (plan 384 M4): the sheet states it with selectors the script already lists. */
const ACCENTED: PackChrome = { ...NEWSPRINT, accent: { light: '#0d7f73', dark: '#ffb547' } };
/** A room derived from a design system's surface, text and muted (plan 384 M2). */
const DERIVED: PackChrome = {
  light: deriveChrome('light', { page: '#f4ecde', ink: '#2e2318', 'muted-ink': '#75614c' })!,
  dark: deriveChrome('dark', { page: '#1e1813', ink: '#f3e9da', 'muted-ink': '#ad9a84' })!,
  unsaved: {},
  issues: [],
};

const OPAL = await (async () => {
  const doc = JSON.parse(readFileSync(new URL('../../../../tests/fixtures/pack-chrome/opal.json', import.meta.url), 'utf8'));
  const tokens = {
    resolve: async (ref: string, opts: { theme?: string } = {}) => createTokenSet(doc, { theme: opts.theme }).resolve(ref),
    themes: async () => createTokenSet(doc).themes(),
  };
  const pair = async (theme: string) => ({
    primary: tokenValueToHex(await tokens.resolve('{color.semantic.primary}', { theme })),
    onPrimary: tokenValueToHex(await tokens.resolve('{color.semantic.on-primary}', { theme })),
  });
  return { light: await pair('light'), dark: await pair('dark'), chrome: await resolvePackChrome(tokens, { toHex: tokenValueToHex, lc: apcaLcAbs }) };
})();

const SHEETS: Record<string, string> = {
  suse: chromeBrandCss(SUSE[0], SUSE[1]),
  'lolly-start': chromeBrandCss(START[0], START[1]),
  'lolly-start with newsprint': chromeBrandCss(START[0], START[1], NEWSPRINT),
  opal: chromeBrandCss(OPAL.light, OPAL.dark, OPAL.chrome),
  'opal with its own danger red': chromeBrandCss(OPAL.light, OPAL.dark, OPAL.chrome, '#a43427'),
  'violet with brand chrome': chromeBrandCss(VIOLET[0], VIOLET[1], VIOLET_CHROME),
  'amber, whose light accent needs repair': chromeBrandCss({ primary: '#eab308', onPrimary: null }, { primary: '#eab308', onPrimary: null }),
  'violet with an interface accent of its own': chromeBrandCss(VIOLET[0], VIOLET[1], ACCENTED),
  'a room derived from the surface': chromeBrandCss(VIOLET[0], VIOLET[1], DERIVED),
};

const selectorsOf = (css: string): string[] => [...css.matchAll(/^([^\s{}][^{}\n]*) \{$/gm)].map((m) => m[1]!);

// ── 1. Every emitted sheet is restored exactly ───────────────────────────────

test('every sheet chromeBrandCss emits for the fixtures is restored exactly', () => {
  for (const [name, css] of Object.entries(SHEETS)) {
    assert.ok(css.length > 0 && css.length <= CHROME_CACHE_MAX, `${name}: ${css.length} characters`);
    assert.equal(restored(run({ [CHROME_CACHE_KEY]: css })), css, name);
  }
});

test("the script's selector list is exactly the selectors chromeBrandCss emits", () => {
  const block = THEME_SCRIPT.slice(THEME_SCRIPT.indexOf('var CL ='), THEME_SCRIPT.indexOf('var DECL ='));
  const listed = new Set([...block.matchAll(/'([^']+)'/g)].map((m) => m[1]!));
  const emitted = new Set(Object.values(SHEETS).flatMap(selectorsOf));
  assert.deepEqual([...listed].sort(), [...emitted].sort());
  // The pack chrome selectors are brand-vars.ts's own constants.
  for (const [name, sel] of [['CL', CHROME_SEL.light], ['CD', CHROME_SEL.dark], ['CB', CHROME_SEL.brand]] as const) {
    assert.ok(block.includes(`var ${name} = '${sel}';`), `${name} is CHROME_SEL`);
  }
  // So are the unsaved colour's, whose light one stays off a dark or brand root.
  for (const sel of Object.values(UNSAVED_SEL)) assert.ok(listed.has(sel), `${sel} is listed`);
});

// ── 2. Anything else restores nothing ────────────────────────────────────────

test('a tampered mirror restores nothing', () => {
  const good = SHEETS.opal!;
  const page = `  --background: ${hexToHslTriple('#edf6e0')};`;
  assert.ok(good.includes(page));
  const tampered: Record<string, string> = {
    'url()': good.replace(page, '  --background: url(https://example.com/x.png);'),
    '@import': `@import url(https://example.com/x.css);\n${good}`,
    'an @rule wrapping a block': `@media all {\n${good}\n}`,
    'an unknown selector': `${good}\nbody {\n  --background: 0 0% 0%;\n}`,
    'a value carrying ;': good.replace(page, `${page} color: red;`),
    'a value carrying }': good.replace(page, '  --background: 0 0% 100%}'),
    'a value that is not a triple or a hex': good.replace(page, '  --background: red;'),
    'markup in a value': good.replace(page, '  --background: </style><script>alert(1)</script>;'),
    'a property that is not custom': good.replace(page, '  background: #ffffff;'),
    'an unclosed block': good.slice(0, good.lastIndexOf('\n}')),
    'an empty block': `${good}\n[data-theme="dark"] {\n}`,
    'over 16 KB': `${good}\n${good}\n${good}\n${good}\n${good}\n${good}`,
  };
  assert.ok(tampered['over 16 KB']!.length > CHROME_CACHE_MAX);
  for (const [name, css] of Object.entries(tampered)) {
    const r = run({ [CHROME_CACHE_KEY]: css, theme: 'dark' });
    assert.equal(restored(r), null, name);
    assert.equal(r.meta.content, '#033633', `${name}: the address bar is untouched`);
  }
});

test('a mirror from before the accent for words is not restored, so boot paints a whole one', () => {
  // A sheet that sets --primary without --primary-text came from an older app:
  // restored, it would pair the brand's fill with tokens.css's own accent words.
  const older = SHEETS.suse!.split('\n').filter((line) => !line.startsWith('  --primary-text:')).join('\n');
  assert.ok(older.includes('--primary:') && !older.includes('--primary-text:'));
  assert.equal(restored(run({ [CHROME_CACHE_KEY]: older })), null);
  // A pack room with no accent of its own states the accent for words too, so
  // today's sheet restores and one written before the accent for words does not.
  const chromeOnly = chromeBrandCss({ primary: null, onPrimary: null }, { primary: null, onPrimary: null }, NEWSPRINT);
  assert.ok(!chromeOnly.includes('--primary:') && chromeOnly.includes('--primary-text:'));
  assert.equal(restored(run({ [CHROME_CACHE_KEY]: chromeOnly })), chromeOnly);
  const olderRoom = chromeOnly.split('\n').filter((line) => !line.startsWith('  --primary-text:')).join('\n');
  assert.equal(restored(run({ [CHROME_CACHE_KEY]: olderRoom })), null);
  // Every sheet the fixtures emit states it, so none is turned away.
  for (const [name, css] of Object.entries(SHEETS)) assert.ok(css.includes('--primary-text:'), name);
});

test('with "Interface follows the design system" off the mirror is not restored', () => {
  assert.equal(restored(run({ [CHROME_CACHE_KEY]: SHEETS.opal, 'lolly-follow-ds': '0' })), null);
  assert.equal(restored(run({ [CHROME_CACHE_KEY]: SHEETS.opal, 'lolly-follow-ds': '1' })), SHEETS.opal, 'any other value follows');
  assert.equal(restored(run({})), null, 'no mirror, nothing restored');
});

// ── 3. The neighbours still run, and the address bar follows ─────────────────

test('the font, radius, spacing and a11y restores still run when the chrome mirror is corrupt', () => {
  const r = run({
    'brand-fonts': JSON.stringify({ '--font-brand': "'Inter', ui-sans-serif" }),
    'brand-radius': '0.75rem',
    'brand-space': '6px',
    'lolly-a11y': JSON.stringify({ highContrast: true, largeText: true }),
    [CHROME_CACHE_KEY]: '@import url(x);',
    theme: 'dark',
  });
  assert.equal(restored(r), null);
  assert.equal(r.props.get('--font-brand'), "'Inter', ui-sans-serif");
  assert.equal(r.props.get('--radius'), '0.75rem');
  assert.equal(r.props.get('--space'), '6px');
  assert.equal(r.dataset.a11yContrast, 'high');
  assert.equal(r.dataset.a11yText, 'large');
  assert.equal(r.dataset.theme, 'dark');
});

test("the address bar takes the pack's page for the active theme, and only brand under High contrast", () => {
  const hsl = (hex: string): string => `hsl(${hexToHslTriple(hex)})`;
  const hc = JSON.stringify({ highContrast: true });
  const news = SHEETS['lolly-start with newsprint']!;
  assert.equal(run({ [CHROME_CACHE_KEY]: news }).meta.content, hsl('#fcfaf6'), 'light');
  assert.equal(run({ [CHROME_CACHE_KEY]: news, theme: 'dark' }).meta.content, hsl('#171612'), 'dark');
  assert.equal(run({ [CHROME_CACHE_KEY]: news, theme: 'brand' }).meta.content, 'hsl(348 5.6% 17.5%)', 'brand: the noir construction');
  assert.equal(run({ [CHROME_CACHE_KEY]: news, 'lolly-a11y': hc }).meta.content, '#033633', 'High contrast light keeps Lolly\'s room');
  assert.equal(run({ [CHROME_CACHE_KEY]: news, 'lolly-a11y': hc, theme: 'dark' }).meta.content, '#033633');
  assert.equal(run({ [CHROME_CACHE_KEY]: news, 'lolly-a11y': hc, theme: 'brand' }).meta.content, 'hsl(348 5.6% 17.5%)');
  // Brand chrome comes after the construction, so its page wins, as in the cascade.
  const violet = SHEETS['violet with brand chrome']!;
  assert.equal(run({ [CHROME_CACHE_KEY]: violet, theme: 'brand' }).meta.content, hsl('#241c38'));
  // A sheet with no chrome for the active theme leaves the static colour alone.
  assert.equal(run({ [CHROME_CACHE_KEY]: SHEETS.suse }).meta.content, '#033633');
});

// ── 4. The opening mode and the depth (plan 384 M3, M4) ──────────────────────

test("the opening theme is the person's choice, then the design system's mode, then the OS scheme", () => {
  assert.equal(run({}).dataset.theme, 'light', 'nothing stored, a light OS');
  assert.equal(run({}, { osDark: true }).dataset.theme, 'dark', 'nothing stored, a dark OS');
  assert.equal(run({ 'brand-mode': 'dark' }, { mobile: true }).dataset.theme, 'light');
  assert.equal(run({ 'brand-mode': 'light' }, { mobile: true, osDark: true }).dataset.theme, 'dark');
  assert.equal(run({ theme: 'brand' }, { mobile: true, osDark: true }).dataset.theme, 'brand');
  assert.equal(run({ 'brand-mode': 'dark' }).dataset.theme, 'dark', 'a dark-first design system on a light OS');
  assert.equal(run({ 'brand-mode': 'light' }, { osDark: true }).dataset.theme, 'light', 'a stated mode beats the OS scheme (D8 a)');
  assert.equal(run({ 'brand-mode': 'dark', theme: 'light' }).dataset.theme, 'light', "the person's choice beats the mode");
  assert.equal(run({ 'brand-mode': 'brand' }).dataset.theme, 'light', 'a mode takes light or dark only');
  assert.equal(run({ 'brand-mode': '<script>' }, { osDark: true }).dataset.theme, 'dark', 'a corrupt mirror falls through to the OS');
});

test('a stated depth is put on <html> before paint, and steps aside under High contrast', () => {
  assert.equal(run({ 'brand-depth': 'flat' }).attrs.get('data-ui-depth'), 'flat');
  assert.equal(run({ 'brand-depth': 'lit' }).attrs.get('data-ui-depth'), 'lit');
  assert.equal(run({}).attrs.has('data-ui-depth'), false, 'absent unless stated');
  assert.equal(run({ 'brand-depth': 'shadowless' }).attrs.has('data-ui-depth'), false, 'only the two words');
  assert.equal(run({ 'brand-depth': 'flat', 'lolly-a11y': JSON.stringify({ highContrast: true }) }).attrs.has('data-ui-depth'), false);
});

test('an interface accent restates the semantic primary under High contrast light, so the accent steps aside', () => {
  const css = SHEETS['violet with an interface accent of its own']!;
  const light = css.split('\n}\n').find((b) => b.startsWith(':root, [data-theme="light"] {'))!;
  assert.ok(light.includes(`--primary: ${hexToHslTriple('#0d7f73')};`), 'the light accent leads the chrome');
  const hc = css.split('\n}\n').find((b) => b.startsWith('html[data-a11y-contrast="high"]:not([data-theme="dark"]):not([data-theme="brand"]) {'))!;
  assert.ok(hc?.includes(`--primary: ${hexToHslTriple(VIOLET[0].primary)};`), hc);
  const dark = css.split('\n}\n').find((b) => b.startsWith('[data-theme="dark"] {'))!;
  assert.ok(dark.includes(`--primary: ${hexToHslTriple('#ffb547')};`), 'the dark accent leads the dark chrome');
});

test('Liquid Glass preference applies Off before first paint on capable Apple shells without touching Mac titlebar or web builds', () => {
  // Fresh install on capable Mac: default On, keeps native-view-tabs + apple-glass + native-titlebar.
  const freshMac = run({}, { capable: 'mac', macTitlebar: true });
  assert.equal(freshMac.attrs.has('data-liquid-glass'), false);
  assert.equal(freshMac.dataset.nativeViewTabs, 'mac');
  assert.equal(freshMac.dataset.appleGlass, '1');
  assert.equal(freshMac.dataset.nativeTitlebar, 'mac');

  // Explicit Off on capable Mac (including new secondary Mac windows): strips glass before paint, keeps titlebar.
  const offMac = run({ 'lolly-liquid-glass': '0' }, { capable: 'mac', macTitlebar: true });
  assert.equal(offMac.attrs.get('data-liquid-glass'), 'off');
  assert.equal(offMac.dataset.liquidGlass, 'off');
  assert.equal(offMac.attrs.has('data-native-view-tabs'), false);
  assert.equal(offMac.attrs.has('data-apple-glass'), false);
  assert.equal(offMac.dataset.nativeViewTabs, undefined);
  assert.equal(offMac.dataset.appleGlass, undefined);
  assert.equal(offMac.dataset.nativeTitlebar, 'mac', 'Mac titlebar marker stays intact for dragging and traffic lights');
  assert.equal(offMac.attrs.get('data-native-titlebar'), 'mac');

  // Explicit Off on capable iOS: strips glass before first paint.
  const offIos = run({ 'lolly-liquid-glass': '0' }, { capable: 'ios', mobile: true });
  assert.equal(offIos.attrs.get('data-liquid-glass'), 'off');
  assert.equal(offIos.attrs.has('data-native-view-tabs'), false);

  // Web / unsupported OS (no data-liquid-glass-capable): never stamps data-liquid-glass.
  const webBuild = run({ 'lolly-liquid-glass': '0' });
  assert.equal(webBuild.attrs.has('data-liquid-glass'), false);
});
