// SPDX-License-Identifier: MPL-2.0
/**
 * Quote (community/quote-card): layouts, source lines, design-system colours and motion.
 *
 * Loads the real tool from disk and drives it through the engine, so this guards what
 * ships. What needs a real browser (fit, the SVG file, the Design timeline, the video
 * export) is in tests/quote-card.browser.test.ts.
 *
 * Run with: node --test tests/quote-card.test.ts
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { parseUrlState, RESERVED } from '../engine/src/url-mode.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const root = new URL('../community/', import.meta.url);
const read = (path: string): Promise<string> => readFile(new URL(path, root), 'utf8');
const tool = await loadTool('quote-card', read);
const template = await read('quote-card/template.html');
const hooksSource = await read('quote-card/hooks.js');

async function hydrate(values: Record<string, InputValue>, host = baseHost()): Promise<string> {
  const runtime = await createRuntime(tool, host, values);
  const html = runtime.getHydrated();
  runtime.destroy();
  return html;
}

/** What the template prints once the parts a browser ignores are gone. */
function normal(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s*data-(?:canvas-input|framing)="[^"]*"/g, '')
    .replace(/<span>([^<]*)<\/span>/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/> </g, '><')
    .trim();
}

test('Motion none is byte-identical to the same inputs without the field', async () => {
  const inputs = { quote: 'Say less.', name: 'Ada', role: 'Editor', layout: 'type', ground: 'ink' };
  assert.equal(await hydrate({ ...inputs, motion: 'none' }), await hydrate(inputs));
  for (const layout of ['beside', 'centred', 'glyph', 'pull', 'citation', 'portrait', 'marker']) {
    assert.equal(await hydrate({ ...inputs, layout, motion: 'none' }), await hydrate({ ...inputs, layout }), layout);
  }
  const link = parseUrlState('quote=Say+less.&layout=type&motion=none', tool.manifest).values;
  const without = parseUrlState('quote=Say+less.&layout=type', tool.manifest).values;
  assert.equal(await hydrate(link), await hydrate(without), 'and the same through a link');
});

test('an old link draws the markup it always drew', async () => {
  // The template as it shipped, for the inputs a link could carry then.
  const was = (ground: string, layout: string, q: string, name: string, role: string, photo: string): string =>
    `<div class="qc qc-${ground} qc-${layout}${photo ? ' qc-has-photo' : ''}">`
    + (photo ? `<div class="qc-photo"><img src="${photo}" alt=""></div>` : '')
    + '<div class="qc-words"><svg class="qc-mark" viewBox="0 0 48 36" aria-hidden="true"><path d="M0 36V20C0 9 7 2 19 0l2 6c-7 2-10 6-10 11h9v19H0Zm27 0V20C27 9 34 2 46 0l2 6c-7 2-10 6-10 11h9v19H27Z"/></svg>'
    + `<p class="qc-quote">${q}</p>`
    + (name ? `<p class="qc-name">${name}</p>` : '')
    + (role ? `<p class="qc-role">${role}</p>` : '')
    + '</div></div>';
  // What this version adds and a browser draws the same: reading direction, and marks
  // for the script to find. A link never asked for any of them.
  const added = (html: string): string => normal(html)
    .replace(/ dir="auto"/g, '')
    .replace(/ data-qc-(?:gfx|meta)=""/g, '')
    .replace(/ data-qc-(?:gfx|meta)(?=[ >])/g, '');
  const cases: Array<[string, string, string, string, string, string]> = [
    ['lead', 'beside', 'The best tools disappear.', 'Maya', 'Head of Product', 'asset:lolly/demo/sample-portrait'],
    ['ink', 'centred', 'Words only.', 'Maya', '', ''],
    ['paper', 'beside', 'No picture here.', '', 'Editor', ''],
  ];
  for (const [ground, layout, quote, name, role, photo] of cases) {
    const link = new URLSearchParams({ quote, name, role, ground, layout, ...(photo ? { headshot: 'lolly/demo/sample-portrait' } : {}) });
    const state = parseUrlState(link.toString(), tool.manifest);
    const html = await hydrate(state.values);
    assert.equal(added(html), was(ground, layout, quote, name, role, photo), `${ground} ${layout}`);
  }
  const manifest = JSON.parse(await read('quote-card/tool.json'));
  const options = manifest.inputs.find((i: { id: string }) => i.id === 'layout').options.map((o: { value: string }) => o.value);
  assert.deepEqual(options.slice(0, 2), ['beside', 'centred'], 'the old values keep their place and their meaning');
  const grounds = manifest.inputs.find((i: { id: string }) => i.id === 'ground').options.map((o: { value: string }) => o.value);
  assert.deepEqual(grounds, ['lead', 'ink', 'paper']);
  assert.equal(manifest.id, 'quote-card');
  assert.equal(manifest.engineVersion, '^1.293.0', 'followsCanvasSize sets the engine floor to ^1.293.0 (Plan 378 M10)');
});

test('every input travels in a link and none takes a reserved name', async () => {
  const manifest = tool.manifest;
  // The CLI reads some flags itself, and `--link` is one: an input with that id could never be set there.
  const cli = await readFile(new URL('../shells/cli/src/run.ts', import.meta.url), 'utf8');
  const flags = /CLI_FLAGS = new Set\(\[([\s\S]*?)\]\)/.exec(cli)![1]!;
  assert.match(flags, /'link'/, 'this check still reads the list');
  for (const input of manifest.inputs) {
    assert.ok(!RESERVED.has(input.id), `${input.id} is not reserved`);
    assert.ok(!flags.includes(`'${input.id}'`), `${input.id} is not a flag the CLI keeps for itself`);
  }
  const state = parseUrlState('quote=Q&phrase=P&source=S&publication=J&date=1843&url=https%3A%2F%2Fexample.com&motion=word&layout=citation', manifest);
  assert.equal(state.values.phrase, 'P');
  assert.equal(state.values.source, 'S');
  assert.equal(state.values.publication, 'J');
  assert.equal(state.values.date, '1843');
  assert.equal(state.values.url, 'https://example.com');
  assert.equal(state.values.motion, 'word');
});

test('nothing the person typed reaches the page unescaped', async () => {
  const evil = '<img src=x onerror=alert(1)>"&';
  for (const layout of ['type', 'citation', 'marker']) {
    const html = normal(await hydrate({ quote: `Before ${evil} after`, phrase: evil, name: evil, role: evil, source: evil, publication: evil, date: evil, url: `https://x.test/${evil}`, layout, motion: 'word' }));
    assert.doesNotMatch(html, /<img src=x/, layout);
    assert.match(html, /&lt;img/, layout);
  }
});

const linkLine = async (values: Record<string, InputValue>): Promise<{ cls: string; parts: string[] }> => {
  const html = normal(await hydrate({ quote: 'Q', layout: 'citation', ...values }));
  const m = /<p class="(qc-link[^"]*)"[^>]*>([\s\S]*?)<\/p>/.exec(html)!;
  return { cls: m[1]!, parts: [...m[2]!.matchAll(/<span class="qc-link-part">([\s\S]*?)<\/span>/g)].map((part) => part[1]!) };
};

test('a link offers its path parts first, then the punctuation inside a part, and keeps every character', async () => {
  const { parts } = await linkLine({ url: 'https://www.example.org/wiki/Scientific_Memoirs/3/Sketch_of_the-Engine?a=1&b=2#end/' });
  assert.deepEqual(parts.map((part) => part.replace(/<wbr>/g, '')), ['example.org/', 'wiki/', 'Scientific_Memoirs/', '3/', 'Sketch_of_the-Engine', '?a=1', '&amp;b=2', '#end']);
  assert.equal(parts[2], 'Scientific<wbr>_Memoirs/');
  assert.equal(parts[4], 'Sketch<wbr>_of<wbr>_the<wbr>-Engine');
  assert.equal(parts[5], '?a<wbr>=1');
  assert.deepEqual((await linkLine({ url: 'https://example.com/' })).parts, ['example<wbr>.com']);
  const evil = await linkLine({ url: 'https://x.org/<img src=y onerror=z>' });
  assert.doesNotMatch(evil.parts.join(''), /<img/);
  assert.match(evil.parts.join('').replace(/<wbr>/g, ''), /&lt;img src=y onerror=z&gt;/);
});

test('in Arabic the reference takes its own comma, the work stays upright and the link keeps to the same edge', async () => {
  const arabic = { quote: 'أفضل الأدوات تختفي', name: 'مايا', role: 'رئيسة', source: 'كتاب', publication: 'مجلة', date: '2024', url: 'https://example.org/a' };
  const html = normal(await hydrate({ ...arabic, layout: 'citation' }));
  const ref = /<p class="qc-ref"[^>]*>([\s\S]*?)<\/p>/.exec(html)![1]!;
  assert.equal(ref, 'مايا\u060C رئيسة. <cite class="qc-cite-upright">كتاب</cite>. مجلة\u060C 2024.');
  assert.equal((await linkLine({ ...arabic })).cls, 'qc-link qc-link-end');
  assert.equal((await linkLine({ ...arabic, layout: 'beside' })).cls, 'qc-link qc-link-end', 'a person reads the card from the same side in any layout');
  assert.equal((await linkLine({ ...arabic, layout: 'centred' })).cls, 'qc-link', 'centred stays centred');
  assert.equal((await linkLine({ url: 'https://example.org/a' })).cls, 'qc-link');
  const latin = normal(await hydrate({ quote: 'Q', layout: 'citation', name: 'Ada', role: 'Editor', source: 'A Work', publication: 'Nature', date: '1843' }));
  assert.match(latin, /Ada, Editor\. <cite>A Work<\/cite>\. Nature, 1843\./, 'Latin keeps its comma and its italic');
  const asked = normal(await hydrate({ quote: 'Q', layout: 'citation', name: 'مايا', role: '', source: 'لماذا؟' }));
  assert.match(asked, /لماذا؟<\/cite>(?!\.)/, 'a question mark in Arabic is not doubled');
});

test('an empty field leaves no gap and no stray punctuation', async () => {
  const words = (html: string): string => normal(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const ref = async (values: Record<string, InputValue>): Promise<string> => {
    const html = await hydrate({ quote: 'Q', layout: 'citation', ...values });
    const m = /<p class="qc-ref"[^>]*>([\s\S]*?)<\/p>/.exec(html);
    return m ? words(m[1]!) : '';
  };
  assert.equal(await ref({ name: '', role: '' }), '', 'nothing typed, no reference');
  assert.doesNotMatch(normal(await hydrate({ quote: 'Q', layout: 'citation', name: '', role: '' })), /qc-rule/, 'and no rule waiting for one');
  assert.equal(await ref({ name: 'Ada', role: '' }), 'Ada.');
  assert.equal(await ref({ name: 'Ada', role: 'Editor' }), 'Ada, Editor.');
  assert.equal(await ref({ name: '', role: '', source: 'A Work' }), 'A Work.');
  assert.equal(await ref({ name: '', role: '', publication: 'Nature', date: '1843' }), 'Nature, 1843.');
  assert.equal(await ref({ name: '', role: '', date: '1843' }), '1843.');
  assert.equal(await ref({ name: 'Ada', role: '', source: 'Why?', publication: 'Nature', date: '' }), 'Ada. Why? Nature.', 'a mark already there is not doubled');
  const plain = normal(await hydrate({ quote: 'Q', layout: 'type', name: '', role: '' }));
  for (const part of ['qc-name', 'qc-role', 'qc-source', 'qc-link']) assert.doesNotMatch(plain, new RegExp(`class="${part}`), part);
  const beside = await hydrate({ quote: 'Q', layout: 'pull', name: '', role: '', source: 'A Work', date: '1843' });
  assert.equal(words(/<p class="qc-source"[^>]*>([\s\S]*?)<\/p>/.exec(beside)![1]!), 'A Work, 1843');
  assert.doesNotMatch(normal(await hydrate({ quote: 'Q', layout: 'pull', name: '', role: '', date: '' })), /qc-source/);
});

test('the phrase marks what was typed, and never a guess', async () => {
  const marker = (quote: string, phrase: string): Promise<string> => hydrate({ quote, phrase, layout: 'marker' });
  const marked = (html: string): string => [...html.matchAll(/class="qc-w qc-hl"[^>]*>(?:<span class="qc-hlbg"[^>]*><\/span>)?([^<]*)</g)].map(m => m[1]).join(' ');
  assert.equal(marked(await marker('The best tools disappear.', 'best tools')), 'best tools');
  assert.equal(marked(await marker('The best tools disappear.', 'BEST TOOLS')), 'best tools', 'ignoring case');
  assert.equal(marked(await marker('The best tools disappear.', 'worst')), '', 'not in the quote, so nothing');
  assert.equal(marked(await marker('The best tools disappear.', '')), '');
  assert.equal(marked(await marker('The best tools disappear, so.', 'disappear')), 'disappear,', 'a mark stays with its word, so it never sits half under the edge');
  assert.equal(marked(await marker('Disappearing acts', 'appear')), 'Disappearing', 'a word is not cut in two');
  assert.equal(marked(await marker('工具无形，让作品说话。', '无形')), '无 形，', 'a closing mark stays with the character before');
  assert.doesNotMatch(normal(await hydrate({ quote: 'Plain words', phrase: 'Plain', layout: 'type' })), /qc-hl/, 'other layouts strengthen it instead');
  assert.match(await hydrate({ quote: 'Plain words', phrase: 'Plain', layout: 'type' }), /<span class="qc-em">Plain<\/span>/);
});

test('motion splits by word, keeps a reading order and holds punctuation to its character', async () => {
  const units = (html: string): string[] => [...html.matchAll(/class="qc-w(?: [^"]*)?"[^>]*>([^<]*)</g)].map(m => m[1]!);
  assert.deepEqual(units(await hydrate({ quote: 'Say less now', layout: 'type', motion: 'word' })), ['Say', 'less', 'now']);
  assert.deepEqual(units(await hydrate({ quote: 'Say less now', layout: 'type', motion: 'draw' })), [], 'a block entrance needs no units');
  assert.deepEqual(units(await hydrate({ quote: 'Say less now', layout: 'type' })), [], 'nor does a still');
  assert.deepEqual(units(await hydrate({ quote: 'كلمة واحدة', layout: 'type', motion: 'word' })), ['كلمة', 'واحدة'], 'Arabic moves by word, kept joined');
  assert.deepEqual(units(await hydrate({ quote: 'هذا Lolly Tools هنا', layout: 'type', motion: 'word' })), [], 'mixed directions stay inline, because order matters more');
  assert.deepEqual(units(await hydrate({ quote: '道具は「作品」、語る。', layout: 'type', motion: 'word' })),
    ['道', '具', 'は', '「作', '品」、', '語', 'る。'], 'no line starts or ends on the wrong mark');
  const html = await hydrate({ quote: 'Say less', layout: 'type', motion: 'word' });
  assert.match(html, /role="text" aria-label="Say less"/, 'the whole sentence is still read aloud');
  assert.match(html, /<span class="qc-w" aria-hidden="true">Say<\/span> <span class="qc-w"/, 'with a real space between units');
});

test('a long quote deals faster, and the clip holds long enough to read twice', async () => {
  const data = (html: string) => JSON.parse(/class="qc-motion-data">([\s\S]*?)<\/script>/.exec(html)![1]!);
  const short = data(await hydrate({ quote: 'Say less.', layout: 'type', motion: 'word' }));
  assert.equal(short.staggerMs, 80);
  assert.equal(short.holdMs, 2000, 'never under two seconds');
  const many = Array.from({ length: 120 }, (_, i) => `w${i}`).join(' ');
  const long = data(await hydrate({ quote: many, layout: 'type', motion: 'word' }));
  assert.ok(long.staggerMs * 120 <= 5000, 'an entrance stays an entrance');
  assert.equal(long.holdMs, 12000, 'and the hold is capped');
});

// ── Motion plan ─────────────────────────────────────────────────────────────

const motionSource = template.slice(template.indexOf('// qc-motion-start'), template.indexOf('// qc-motion-end'));
const motion: any = vm.createContext({ Math });
vm.runInContext(motionSource, motion);
const PLAN = { unitMs: 400, blockMs: 700, staggerMs: 80, ease: 'cubic-bezier(0.05,0.7,0.1,1)', holdMs: 2000 };

test('one thing moves at a time, and the graphic, the quote and the name keep their order', () => {
  for (const name of ['word', 'line', 'sweep', 'draw']) {
    const plan = motion.qcPlan({ ...PLAN, motion: name }, { gfx: 1, units: 6, lines: 2, marks: 2, meta: 2 });
    assert.equal(plan.gfx.at, 0, name);
    const quote = plan.unit ?? plan.mark ?? plan.block;
    assert.ok(quote.at > 0, `${name}: the quote starts after the graphic`);
    assert.ok(plan.meta.at > quote.at, `${name}: the name follows the quote`);
    assert.ok(plan.end > plan.meta.at, name);
  }
  assert.equal(motion.qcPlan({ ...PLAN, motion: 'word' }, { gfx: 0, units: 3, lines: 1, marks: 0, meta: 0 }).unit.at, 0, 'nothing to wait for');
  assert.ok(motion.qcPlan({ ...PLAN, motion: 'sweep' }, { gfx: 0, units: 0, lines: 0, marks: 0, meta: 0 }).block, 'a sweep with no phrase fades the words in');
  assert.ok(motion.qcPlan({ ...PLAN, motion: 'word' }, { gfx: 0, units: 0, lines: 0, marks: 0, meta: 0 }).block, 'mixed directions fade the block in');
});

test('the plan is a pure function, so a frame is the same wherever it is drawn', () => {
  const a = motion.qcPlan({ ...PLAN, motion: 'line' }, { gfx: 1, units: 8, lines: 3, marks: 0, meta: 1 });
  const b = motion.qcPlan({ ...PLAN, motion: 'line' }, { gfx: 1, units: 8, lines: 3, marks: 0, meta: 1 });
  assert.deepEqual({ ...a }, { ...b });
  assert.doesNotMatch(motionSource, /Date|performance|random/i, 'no clock and no dice in the plan');
  assert.equal(motion.qcSpec('rise', false, 400, PLAN.ease, 80), 'qc-rise 400ms cubic-bezier(0.05,0.7,0.1,1) 80ms');
  assert.equal(motion.qcSpec('wipe', true, 700, PLAN.ease, 0), 'qc-wipe-rtl 700ms linear 0ms', 'a wipe keeps an even pace, against the reading direction');
});

test('the export clock declares a still pose, and the preview respects reduced motion', () => {
  assert.match(template, /__lollyFrameRender\.stillPose = true/);
  assert.match(template, /if \(!\(clipSec > 0\)\) \{ settle\(\);/, 'a still is the page at rest');
  assert.match(template, /prefers-reduced-motion: reduce/);
  assert.match(template, /data-a11y-motion/);
  const css = motionSource + (template.match(/<style[\s\S]*?<\/style>/) ?? [''])[0];
  assert.doesNotMatch(css, /prefers-reduced-motion/, 'an export never reads the preference');
});

test('durations and the curve come from the design system where it names them', async () => {
  const data = (html: string) => JSON.parse(/class="qc-motion-data">([\s\S]*?)<\/script>/.exec(html)![1]!);
  const tokens = {
    resolve: async (ref: string) => ({
      '{motion.duration.medium}': { value: 250, unit: 'ms' },
      '{motion.duration.long}': '0.9s',
      '{motion.curve.emphasised}': [0.2, 0, 0, 1],
    } as Record<string, unknown>)[ref] ?? null,
    colors: async () => [],
    get: async () => ({}),
  };
  const named = data(await hydrate({ quote: 'Say less.', layout: 'type', motion: 'word' }, baseHost({ tokens })));
  assert.equal(named.unitMs, 250);
  assert.equal(named.blockMs, 900);
  assert.equal(named.ease, 'cubic-bezier(0.2,0,0,1)');
  const silent = data(await hydrate({ quote: 'Say less.', layout: 'type', motion: 'word' }));
  assert.equal(silent.unitMs, 400, 'a system that names no motion keeps the built-in timing');
  assert.equal(silent.ease, 'cubic-bezier(0.05,0.7,0.1,1)');
});

// ── Colours ─────────────────────────────────────────────────────────────────

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string): number => {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const demo = JSON.parse(await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'));
const start = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));

function hostFor(doc: unknown, selection: Record<string, string>) {
  const set = createTokenSet(doc, { selection } as never);
  return baseHost({ tokens: { resolve: async (ref: string) => set.resolve(ref), get: async () => set, colors: async () => [] } });
}

const SYSTEMS: Array<[string, unknown, Record<string, string>]> = [
  ['Lolly Start light', start, { '': 'light' }],
  ['Lolly Start dark', start, { '': 'dark' }],
  ...['spearmint', 'morning', 'spring', 'beach', 'afternoon', 'midnight'].flatMap((colourway): Array<[string, unknown, Record<string, string>]> => [
    [`Lolly Demo ${colourway} light`, demo, { '': 'light', colourway }],
    [`Lolly Demo ${colourway} dark`, demo, { '': 'dark', colourway }],
  ]),
];

test('every colour comes from the design system and is measured against its own ground', async () => {
  for (const [name, doc, selection] of SYSTEMS) {
    const set = createTokenSet(doc, { selection } as never);
    const slot = (s: string): string => String(set.resolve(`{color.semantic.${s}}`));
    const host = hostFor(doc, selection);
    const grounds = { lead: slot('primary'), ink: slot('text'), paper: slot('surface') };
    for (const [ground, g] of Object.entries(grounds)) {
      const html = await hydrate({ quote: 'Say less now', phrase: 'less', layout: 'marker', ground }, host);
      const style = /class="qc [^"]*" style="([^"]+)"/.exec(html)?.[1];
      assert.ok(style, `${name} ${ground}: the design system was read`);
      const vars = Object.fromEntries(style.split(';').map(p => p.split(':')) as [string, string][]);
      const known = new Set(Object.values(grounds).concat(slot('on-primary'), slot('secondary')).map(c => c.toLowerCase()));
      for (const key of ['--qc-deco', '--qc-band', '--qc-em', '--qc-hl-bg', '--qc-hl-ink']) {
        assert.ok(known.has(vars[key]!.toLowerCase()), `${name} ${ground}: ${key} ${vars[key]} is one of the system's colours`);
      }
      const label = `${name} on ${ground}`;
      assert.ok(contrast(vars['--qc-deco']!, g) >= 2.9, `${label}: the decoration shows, ${contrast(vars['--qc-deco']!, g).toFixed(2)}:1`);
      assert.ok(contrast(vars['--qc-em']!, g) >= 4.4, `${label}: an emphasised word reads, ${contrast(vars['--qc-em']!, g).toFixed(2)}:1`);
      assert.ok(contrast(vars['--qc-hl-ink']!, vars['--qc-hl-bg']!) >= 4.4, `${label}: words on the marker read, ${contrast(vars['--qc-hl-ink']!, vars['--qc-hl-bg']!).toFixed(2)}:1`);
    }
  }
});

// ── A picture behind the words ──────────────────────────────────────────────

const PICTURE = { id: 'user/photo', url: 'data:image/png;base64,iVBORw0KGgo=', type: 'raster', format: 'png' } as unknown as InputValue;
const styleOf = (html: string, cls: string): string => new RegExp(`class="${cls}[^"]*"(?:[^>]*?) style="([^"]+)"`).exec(html)?.[1] ?? '';
const over = (g: number[], a: number, pixel: number): string => '#' + g.map(c => Math.round(pixel + (c - pixel) * a).toString(16).padStart(2, '0')).join('');

test('without a picture behind the words nothing about the card changes', async () => {
  for (const behind of ['block', 'fade', 'wash']) {
    const html = await hydrate({ quote: 'Say less.', behind });
    assert.equal(html, await hydrate({ quote: 'Say less.' }), behind);
    assert.doesNotMatch(html, /class="qc-(?:scene|behind|panel|wash)/);
  }
});

test('words read over the lightest and the darkest picture, in every design system and style', async () => {
  for (const [name, doc, selection] of SYSTEMS) {
    const set = createTokenSet(doc, { selection } as never);
    const slot = (s: string): string => String(set.resolve(`{color.semantic.${s}}`));
    const host = hostFor(doc, selection);
    const inks: Record<string, string> = { lead: slot('on-primary'), ink: slot('surface'), paper: slot('text') };
    for (const ground of ['lead', 'ink', 'paper']) for (const style of ['classic', 'tinted', 'sanctuary', 'contrast']) for (const behind of ['fade', 'wash']) {
      const label = `${name}: ${style} ${behind} on ${ground}`;
      const html = await hydrate({ quote: 'Say less now', phrase: 'less', layout: 'type', ground, style, behind, backdrop: PICTURE }, host);
      const vars = Object.fromEntries(styleOf(html, 'qc ').split(';').map(p => p.split(':')) as [string, string][]);
      const stops = [...styleOf(html, 'qc-wash').matchAll(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/g)].map(m => ({ rgb: [1, 2, 3].map(i => Number(m[i])), a: Number(m[4]) }));
      // The words end where the second stop of a fade sits, so that is the weakest colour under them.
      const weakest = behind === 'fade' ? stops[1]! : stops[0]!;
      if (weakest.a >= 0.94) continue; // The pair has no more contrast to give than the ground itself.
      for (const pixel of [0, 255]) {
        const ground2 = over(weakest.rgb, weakest.a, pixel);
        assert.ok(contrast(vars['--qc-ink'] ?? inks[ground]!, ground2) >= 4.3, `${label}: the words over a ${pixel ? 'white' : 'black'} picture`);
        assert.ok(contrast(vars['--qc-em']!, ground2) >= 4.3, `${label}: an emphasised word over a ${pixel ? 'white' : 'black'} picture`);
        assert.ok(contrast(vars['--qc-deco']!, ground2) >= 2.9, `${label}: a decoration over a ${pixel ? 'white' : 'black'} picture`);
      }
    }
  }
});

test('a colour block takes the corner the words start from, in every shape', async () => {
  const place = async (quote: string, width: number, height: number, behind = 'block'): Promise<Record<string, number>> => {
    const runtime = await createRuntime(tool, baseHost(), { quote, behind, backdrop: PICTURE });
    await runtime.setCanvasSize({ width, height });
    const html = runtime.getHydrated();
    runtime.destroy();
    return Object.fromEntries([...styleOf(html, 'qc ').matchAll(/(left|top|width|height):(-?[\d.]+)%/g)].map(m => [m[1]!, Number(m[2])]));
  };
  for (const [w, h] of [[1920, 1080], [1080, 1080], [1080, 1920], [1500, 500]] as const) {
    const ltr = await place('Say less.', w, h);
    assert.equal(ltr.left, 0, `${w}x${h}: it starts at the left edge`);
    assert.equal(ltr.top! + ltr.height!, 100, `${w}x${h}: and sits on the bottom edge`);
    assert.ok(ltr.width! * ltr.height! <= 6000, `${w}x${h}: the picture keeps at least two fifths of the frame`);
    const rtl = await place('قل القليل', w, h);
    assert.equal(rtl.left! + rtl.width!, 100, `${w}x${h}: an Arabic quote has it on the right`);
  }
  assert.deepEqual(await place('Say less.', 1920, 1080, 'wash'), { left: 0, top: 0, width: 100, height: 100 });
  assert.equal((await place('Say less.', 1920, 1080, 'fade')).height, 100, 'a wide fade runs across');
  assert.equal((await place('Say less.', 1080, 1920, 'fade')).width, 100, 'a tall fade runs up');
});

test('a portrait keeps the place its layout gives it until someone moves it', async () => {
  const still = await hydrate({ quote: 'Say less.', headshot: PICTURE });
  assert.match(still, /<img src="[^"]+" alt="" data-framing="headshotFraming">/, 'no style of its own, and the canvas can still pick it up');
  const moved = await hydrate({ quote: 'Say less.', headshot: PICTURE, headshotFraming: { zoom: 160, x: 40, y: 10, rotate: 0 } as unknown as InputValue });
  assert.match(moved, /<img src="[^"]+" alt="" style="object-fit:contain;[^"]*" data-framing="headshotFraming">/);
});

test('Markdown carries the quote, the emphasis and the source, and escapes what was typed', async () => {
  let md = '';
  const host = baseHost({ export: { render: async (_node: unknown, _format: string, opts: { dataText?: string }) => { md = opts.dataText ?? ''; return new Blob([md]); } } } as never);
  const runtime = await createRuntime(tool, host, { quote: 'Say *less*.\nShow more.', phrase: 'Show more.', name: 'Ada', role: 'Editor', source: 'Notes', date: '1843', url: 'https://example.org/a?b=1' });
  await runtime.export(null as never, 'md');
  runtime.destroy();
  assert.equal(md, '> Say \\*less\\*.\n> **Show more.**\n\n**Ada**, Editor  \n*Notes*, 1843\n\n<https://example.org/a?b=1>\n');
});

test('the words themselves never use the lead colour on the surface', async () => {
  const css = await read('quote-card/styles.css');
  const paper = /^\.qc \{[\s\S]*?^\}/m.exec(css)![0];
  assert.match(paper, /--qc-ink: var\(--brand-text/, 'on paper the words are the text colour');
  assert.doesNotMatch(css, /[^-]color:\s*var\(--brand-primary/, 'no rule colours text with the lead');
  assert.doesNotMatch(css, /font-weight:\s*(?:[1-3]00|[6-9]00|bold)/, 'Design text keeps to 400 and 500');
  assert.doesNotMatch(css, /font-family:(?!\s*var\()/, 'brand fonts only');
});

test('a colourway switch redraws the card the way a fresh mount in that colourway does', async () => {
  const LEADS: Record<string, string> = { spearmint: '#033633', spring: '#da1889' };
  const tokens = {
    resolve: async (ref: string, opts: { selection?: Record<string, string> } = {}) => ({
      '{color.semantic.primary}': LEADS[opts.selection?.colourway ?? 'spearmint'],
      '{color.semantic.on-primary}': '#ffffff',
      '{color.semantic.secondary}': '#008657',
      '{color.semantic.surface}': '#ffffff',
      '{color.semantic.text}': '#09141a',
    } as Record<string, string | undefined>)[ref] ?? '',
    colors: async () => [],
    get: async () => ({}),
  };
  const values = { quote: 'Q', layout: 'pull', ground: 'paper' };
  const live = await createRuntime(tool, baseHost({ tokens }), values);
  assert.match(live.getHydrated(), /--qc-deco:#033633/);
  await live.setTokenSelection({ colourway: 'spring' });
  assert.match(live.getHydrated(), /--qc-deco:#da1889/);
  const fresh = await createRuntime(tool, baseHost({ tokens }), values, { tokenSelection: { colourway: 'spring' } });
  assert.equal(live.getHydrated(), fresh.getHydrated());
  live.destroy();
  fresh.destroy();
});

test('the hooks touch nothing a Worker lacks', () => {
  const { clean, realmBound } = analyseIsolation(hooksSource);
  assert.ok(clean, JSON.stringify(realmBound));
  assert.equal(tool.manifest.isolate, true);
  assert.doesNotMatch(hooksSource, /\bhost\.(?!(?:tokens|assets|log)\b)/, 'optional tokens are guarded; assets and log are required bridge APIs');
});


test('the brand logo is opt-in and uses only the selected identity and background', async () => {
  const requested: string[] = [];
  const tokens = {
    resolve: async (ref: string) => ({
      '{color.semantic.primary}': '#00aa66',
      '{color.semantic.on-primary}': '#111111',
      '{color.semantic.surface}': '#ffffff',
      '{color.semantic.text}': '#112222',
      '{asset.logo.horizontal-primary}': 'selected/logo/colour',
      '{asset.logo.horizontal-primary-reverse}': 'selected/logo/reverse',
      '{asset.logo.horizontal-mono}': 'selected/logo/mono',
    } as Record<string, string>)[ref] ?? '',
    get: async () => ({}), colors: async () => [],
  };
  const host = baseHost({ tokens, assets: { get: async (id: string) => {
    requested.push(id); return { id, url: 'asset:' + id };
  } } });
  assert.doesNotMatch(normal(await hydrate({ quote: 'Q' }, host)), /class="qc-logo"/);
  assert.deepEqual(requested, []);
  for (const [ground, mark] of [['paper', 'colour'], ['ink', 'reverse'], ['lead', 'mono']] as const) {
    const html = normal(await hydrate({ quote: 'Q', ground, brandLogo: true }, host));
    assert.match(html, new RegExp(`class="qc-logo" src="asset:selected/logo/${mark}"`));
  }
  assert.deepEqual(requested, ['selected/logo/colour', 'selected/logo/reverse', 'selected/logo/mono']);
  assert.doesNotMatch(normal(await hydrate({ quote: 'Q', brandLogo: true })), /class="qc-logo"/, 'missing slots leave no broken image');
});

test('paragraph breaks survive phrase emphasis and motion', async () => {
  const quote = 'Take a breath.\n\nMake the next move.';
  for (const layout of ['type', 'marker']) for (const motion of ['none', 'word', 'line']) {
    const html = await hydrate({ quote, phrase: 'Make the next move.', layout, motion });
    const body = /<p class="qc-quote"[^>]*>([\s\S]*?)<\/p>/.exec(html)![1]!;
    assert.equal(body.replace(/<[^>]*>/g, ''), quote, `${layout} ${motion}`);
  }
});
