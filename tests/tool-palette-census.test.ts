// SPDX-License-Identifier: MPL-2.0
/** Plan 378. Hook colours at manifest defaults and on the strict grounds.
 * Baseline counts are distinct colours per tool and system, after the allowlist.
 * Lower the stored count when a tool improves. Never raise a count to pass.
 * The report is opt-in: LOLLY_PALETTE_CENSUS_REPORT=1 node --test "tests/tool-palette-census.test.ts"
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import {
  COMMUNITY,
  SYSTEMS,
  TOOL_IDS,
  TWO_COLOUR,
  censusTool,
  collectColours,
  normalizeColour,
  paletteOf,
  type CensusRow,
  type ColourUse,
  type SystemId,
} from './helpers/tool-palette-census.ts';

const BASELINE = JSON.parse(readFileSync(new URL('./fixtures/tool-palette-census-baseline.json', import.meta.url), 'utf8')) as Record<string, Record<SystemId, number>>;

interface ColourAllowance {
  tool: string;
  path: string;
  colour: string;
  reason: string;
}

// This is an extraction exception, not permission to draw an extra colour.
const COLOUR_ALLOWLIST: ColourAllowance[] = [
  {
    tool: 'contrast-check',
    path: '$.sims.4.key',
    colour: normalizeColour('gray')!,
    reason: 'The simulation key names the greyscale mode; this metadata is not paint.',
  },
  {
    tool: 'chart',
    path: '$._state.cfg.brandSwatches.10.name',
    colour: normalizeColour('khaki')!,
    reason: 'The Lolly Demo swatch name is also a CSS colour name; its value supplies the paint.',
  },
  {
    tool: 'chart',
    path: '$._state.cfg.brandSwatches.11.name',
    colour: normalizeColour('olive')!,
    reason: 'The Lolly Demo swatch name is also a CSS colour name; its value supplies the paint.',
  },
];

const MISSING_LOGO = 'A logo for this background is unavailable in the active design system. Add a matching mark in Logos, or turn off the logo.';
const WARNING_ALLOWLIST: Record<string, { message: string; reason: string }[]> = {
  card: [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  certificate: [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'deck-studio': [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'dynamic-layout': [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'event-name-badge': [{ message: MISSING_LOGO.replace('turn off the logo', 'choose an event logo'), reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'link-card': [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'logo-motion': [{ message: MISSING_LOGO.replace('turn off the logo', 'choose another ground'), reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'multi-page-pdf': [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  stationery: [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  filter: [{ message: 'filter-halftone: default image unavailable', reason: 'No catalog bitmap is supplied; only the returned placeholder colours are measured.' }],
  'finish-preview': [{ message: 'finish-preview: default image unavailable', reason: 'No catalog bitmap is supplied; only the returned placeholder colours are measured.' }],
};

function allowance(id: string, use: ColourUse): ColourAllowance | undefined {
  return COLOUR_ALLOWLIST.find((entry) => entry.tool === id && entry.path === use.path && entry.colour === use.colour);
}

function outsideColours(row: CensusRow): string[] {
  return [...new Set(row.outside.filter((use) => !allowance(row.id, use)).map((use) => use.colour))].sort();
}

function assertBaseline(actual: number, ceiling: number, where: string): void {
  assert.ok(Number.isSafeInteger(ceiling) && ceiling >= 0, `${where}: missing or invalid baseline`);
  assert.ok(actual <= ceiling, `${where}: ${actual} colours exceed the baseline of ${ceiling}`);
  assert.equal(actual, ceiling, `${where}: improved to ${actual}; lower the baseline from ${ceiling}`);
}

function report(rows: CensusRow[]): string {
  const cell = (row: CensusRow) => outsideColours(row).map((colour) => {
    const sources = [...new Set(row.outside.filter((use) => use.colour === colour && !allowance(row.id, use)).map((use) => use.source))];
    return `${colour} (${sources.join(', ')})`;
  }).join('; ') || 'None returned outside the palette';
  return [
    '| Scope | Detail |',
    '| --- | --- |',
    '| Measurement | Distinct colours returned by onInit and its reported patches at manifest defaults, including nested data, markup and CSS. Returned configuration may include colours not drawn by the default template. |',
    '| Systems | Lolly Demo from its public token document; Northwind is an invented system with exactly two colours. Membership includes colours held in each declared theme. |',
    '| Limits | No template scripts, external assets, bitmap pixels, file transforms, live capture, export hooks or alpha compositing. Transparent paint is omitted; nonzero alpha is retained. No content or required fields are seeded. |',
    '| Sources | Shared labels match values observed from shared helper returns. Other shared code is marked untraced; a value match alone does not prove the caller used that helper. |',
    '| Repeat | LOLLY_PALETTE_CENSUS_REPORT=1 node --test "tests/tool-palette-census.test.ts" |',
    '',
    '| Tool id | Lolly Demo: colours outside the palette (source) | Northwind: colours outside the palette (source) | Coverage |',
    '| --- | --- | --- | --- |',
    ...TOOL_IDS.map((id) => {
      const demo = rows.find((row) => row.id === id && row.system === 'demo')!;
      const northwind = rows.find((row) => row.id === id && row.system === 'northwind')!;
      const notes = !demo.init ? ['No onInit hook; template colours are outside this census.'] : ['onInit returned on both systems.'];
      for (const entry of WARNING_ALLOWLIST[id] ?? []) notes.push(entry.reason);
      for (const reason of new Set(COLOUR_ALLOWLIST.filter((entry) => entry.tool === id).map((entry) => entry.reason))) notes.push(reason);
      for (const row of [demo, northwind]) for (const error of row.errors) notes.push(`${row.system}: ${error}`);
      return `| ${id} | ${cell(demo)} | ${cell(northwind)} | ${notes.join(' ').replaceAll('|', '/')} |`;
    }),
    '',
  ].join('\n');
}

test('the colour reader normalizes nested paint, gradients, alpha and SVG data URLs', () => {
  const found = collectColours({
    solid: '#abc',
    nested: [{ ink: 'rgb(170, 187, 204)', edge: 'rgba(36, 54, 75, 0.5)' }],
    gradient: 'linear-gradient(white, hsl(0 0% 0%))',
    style: 'background:var(--paper, #f2e8cf);border:1px solid #24364b;box-shadow:0 0 2px #1234',
    svg: '<svg><path fill="red" stroke="currentColor"/><style>.edge{stroke:#abc}</style><text>#123456</text></svg>',
    json: '{"paint":{"color":"#24364b"}}',
    object: { colorSpace: 'srgb', components: [1, 0, 0] },
    data: 'data:image/svg+xml,' + encodeURIComponent('<svg><rect fill="#abc"/></svg>'),
  });
  assert.deepEqual([...new Set(found.map((use) => use.colour))].sort(),
    ['#000000', '#11223344', '#24364b', '#24364b80', '#aabbcc', '#f2e8cf', '#ff0000', '#ffffff']);
});

test('the colour reader ignores text, ids, URLs, font names and no-paint values', () => {
  assert.deepEqual(collectColours({
    text: 'This text says #123456 and red.',
    html: '<div id="abc" data-color="#123456"><a href="#abc">red</a><script>const paint="#123456"</script></div>',
    css: 'font-family: Black;content:"#123456";background:url(https://example.invalid/#abc)',
    variables: '<div style="color:var(--red);background:var(--brand-blue)"></div>',
    none: ['transparent', 'none', 'currentColor', '#12345600', 'rgba(1,2,3,0)'],
  }), []);
});

test('the comparison palette resolves aliases and keeps exactly two Northwind colours', () => {
  assert.deepEqual([...paletteOf(TWO_COLOUR)].sort(), ['#24364b', '#f2e8cf']);
  assert.ok(paletteOf(SYSTEMS.demo).size > 2);
  const alias = { color: { $type: 'color', paper: { $value: '#abc' }, surface: { $value: '{color.paper}' } } };
  assert.deepEqual([...paletteOf(alias)], ['#aabbcc']);
});

test('the baseline rejects growth and requires reductions to be recorded', () => {
  assertBaseline(2, 2, 'unchanged');
  assert.throws(() => assertBaseline(3, 2, 'growth'), /exceed/);
  assert.throws(() => assertBaseline(1, 2, 'improvement'), /lower the baseline/);
  assertBaseline(1, 1, 'reduced');
});

test('allowances cover only the named metadata field on its own tool', () => {
  const use = { path: '$.sims.4.key', colour: normalizeColour('gray')! };
  assert.ok(allowance('contrast-check', use));
  assert.equal(allowance('contrast-check', { ...use, path: '$.sims.4.fg' }), undefined);
  assert.equal(allowance('chart', use), undefined);
});

test('observing shared returns preserves the colours returned by real hooks', async () => {
  for (const id of ['brief', 'contrast-check']) {
    const observed = await censusTool(id, 'northwind');
    const untouched = await censusTool(id, 'northwind', false);
    assert.deepEqual(observed.errors, []);
    assert.deepEqual(untouched.errors, []);
    const paints = (row: CensusRow) => row.outside.map(({ colour, path }) => ({ colour, path }));
    assert.deepEqual(paints(observed), paints(untouched));
    assert.ok(observed.outside.some((use) => use.source.startsWith('shared ')));
  }
});

type Surface = Record<'surfaceGround' | 'surfacePaper' | 'surfaceInk' | 'surfaceAccent' | 'surfaceOnAccent' |
  'surfaceMuted' | 'surfaceEdge' | 'surfacePanel' | 'surfaceTint' | 'surfaceSpacing' |
  'surfaceEnterSeconds' | 'surfaceCurve' | 'surfaceAccentText', string> & {
  inputNotices: Record<string, { tone: string; text: string }>;
};
type SurfaceHost = {
  color?: ReturnType<typeof makeColorApi>;
  tokens?: { resolve?: (path: string) => Promise<unknown>; get?: () => Promise<ReturnType<typeof createTokenSet>> };
};
function surfaceFor(host: SurfaceHost) {
  const source = readFileSync(new URL('_shared/tool-surface.js', COMMUNITY), 'utf8');
  return new Function('host', `${source}; return toolSurface;`)(host) as (
    values: Record<string, unknown>, aliases?: Record<string, string>, model?: { id: string; isDirty: boolean }[]
  ) => Promise<Surface>;
}
const surfaceHost = (): SurfaceHost => ({
  color: makeColorApi(),
  tokens: { resolve: async (path) => createTokenSet(TWO_COLOUR).resolve(path) },
});

test('toolSurface: current Brand tint output is pinned independently of the tools', async () => {
  assert.deepEqual(await surfaceFor(surfaceHost())({}), {
    inputNotices: {}, surfaceAccentText: '',
    surfaceGround: '#dbd5c1', surfacePaper: '#dbd5c1', surfaceInk: '#24364b',
    surfaceAccent: '#24364b', surfaceOnAccent: '#f2e8cf', surfaceMuted: '#485664',
    surfaceEdge: '#b3b3a9', surfacePanel: '#d2cdbb', surfaceTint: '#c3c0b2',
    surfaceSpacing: '1', surfaceEnterSeconds: '0.7', surfaceCurve: '0.2,0,0,1',
  });
});

test('toolSurface: named grounds, transparent paint and aliased explicit inputs', async () => {
  const surface = surfaceFor(surfaceHost());
  for (const [ground, fill] of Object.entries({ surface: '#f2e8cf', lead: '#24364b', ink: '#24364b' })) {
    const opaque = await surface({ ground });
    const transparent = await surface({ ground, transparentBg: true });
    assert.equal(opaque.surfaceGround, fill);
    assert.deepEqual(transparent, { ...opaque, surfaceGround: 'transparent' });
    assert.ok(makeColorApi().contrast(opaque.surfaceInk!, fill) >= 4.5);
  }
  const explicit = await surface({ ground: 'surface', page: '#24364b', words: '#f2e8cf', spot: '#f2e8cf' },
    { background: 'page', ink: 'words', accent: 'spot' });
  assert.equal(explicit.surfacePaper, '#24364b');
  assert.equal(explicit.surfaceInk, '#f2e8cf');
  assert.equal(explicit.surfaceAccent, '#f2e8cf');
});

test('toolSurface: legacy token get and colour API fallback stay executable', async () => {
  const withGet = await surfaceFor({ color: makeColorApi(), tokens: { get: async () => createTokenSet(TWO_COLOUR) } })({});
  assert.deepEqual(withGet, await surfaceFor(surfaceHost())({}));
  const withoutColourApi = await surfaceFor({ tokens: surfaceHost().tokens })({ ground: 'surface' });
  assert.equal(withoutColourApi.surfacePaper, '#f2e8cf');
  assert.equal(withoutColourApi.surfaceInk, '#24364b');
  const withoutTokens = await surfaceFor({})({ ground: 'surface', background: '#f2e8cf', ink: '#24364b', accent: '#24364b' });
  assert.equal(withoutTokens.surfacePaper, '#f2e8cf');
  assert.equal(withoutTokens.surfaceInk, '#24364b');
});

test('every community tool stays within its palette census baseline', { timeout: 300_000 }, async (t) => {
  assert.deepEqual(Object.keys(BASELINE).sort(), TOOL_IDS, 'include every community tool, including unlisted tools');
  for (const entry of [...COLOUR_ALLOWLIST, ...Object.values(WARNING_ALLOWLIST).flat()]) assert.ok(entry.reason.trim());
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 0, 15, 12) });
  const rows: CensusRow[] = [];
  for (const id of TOOL_IDS) {
    for (const system of Object.keys(SYSTEMS) as SystemId[]) {
      await t.test(`${id} on ${system}`, async () => {
        const row = await censusTool(id, system);
        rows.push(row);
        assert.deepEqual(row.errors, [], 'hook failures must never pass as zero colours');
        if (row.init) assert.equal(row.returned, true, 'onInit must finish within the runtime budget');
        assert.deepEqual([...new Set(row.warnings)].sort(), (WARNING_ALLOWLIST[id] ?? []).map((entry) => entry.message).sort(), 'new warnings fail; remove stale warning allowances');
        const colours = outsideColours(row);
        assertBaseline(colours.length, BASELINE[id]![system], `${id}/${system}: ${colours.join(', ')}`);
      });
    }
  }
  for (const entry of COLOUR_ALLOWLIST) {
    assert.ok(rows.some((row) => row.outside.some((use) => allowance(row.id, use) === entry)), 'remove stale colour allowances');
  }
  if (process.env.LOLLY_PALETTE_CENSUS_REPORT === '1' && rows.length === TOOL_IDS.length * 2) {
    const destination = new URL('../plans-out/', import.meta.url);
    mkdirSync(destination, { recursive: true });
    writeFileSync(new URL('378-census.md', destination), report(rows));
  }
});

const SURFACE_IDS = TOOL_IDS.filter((id) => {
  try { return readFileSync(new URL(`${id}/hooks.js`, COMMUNITY), 'utf8').includes('lolly:shared tool-surface'); }
  catch { return false; }
});
const STRICT_GROUNDS = ['surface', 'lead', 'ink'] as const;
const ACCENT_NOTICE = 'This accent is hard to see on this background. Shapes keep the colour and text uses the ink.';
const INK_NOTICE = 'No colour in this design system reads well as text on this background.';

test('Brand tint hydrated bytes match the pre-change goldens for three tools', async () => {
  const goldens = JSON.parse(readFileSync(new URL('./fixtures/tool-surface-tint.json', import.meta.url), 'utf8')) as Record<string, string>;
  assert.equal(Object.keys(goldens).length, 3);
  for (const [id, sha256] of Object.entries(goldens)) {
    const row = await censusTool(id, 'demo', false, { ground: 'tint' });
    assert.deepEqual(row.errors, []);
    assert.equal(row.returned, true);
    assert.equal(createHash('sha256').update(row.hydrated).digest('hex'), sha256, id);
  }
});

test('strict grounds use palette slots, strongest ink, unchanged shape accent and separate text accent', async () => {
  const slots: Record<string, string> = {
    primary: '#24364b', 'on-primary': '#f2e8cf', surface: '#f2e8cf', text: '#24364b',
    secondary: '#657f99', muted: '#657f99', edge: '#657f99',
  };
  const surface = surfaceFor({ tokens: { resolve: async (path) => slots[path.replace(/^\{color.semantic\.|\}$/g, '')] } });
  const low = await surface({ ground: 'surface', accent: '#f2e8cf' });
  assert.equal(low.surfaceGround, slots.surface);
  assert.equal(low.surfaceAccent, slots.surface);
  assert.equal(low.surfaceAccentText, slots.text);
  assert.equal(low.surfaceInk, slots.text);
  assert.equal(low.surfaceMuted, slots.text);
  assert.equal(low.surfaceEdge, slots.edge);
  assert.equal(low.surfacePanel, slots.surface);
  assert.equal(low.surfaceTint, slots.surface);
  assert.deepEqual(low.inputNotices, { accent: { tone: 'warning', text: ACCENT_NOTICE } });
  const middle = await surface({ ground: 'surface', accent: slots.secondary });
  assert.ok(makeColorApi().contrast(slots.secondary!, slots.surface!) >= 3);
  assert.ok(makeColorApi().contrast(slots.secondary!, slots.surface!) < 4.5);
  assert.equal(middle.surfaceAccent, slots.secondary);
  assert.equal(middle.surfaceAccentText, slots.text);
  assert.ok(makeColorApi().contrast(middle.surfaceOnAccent, slots.secondary!) < 4.5);
  assert.deepEqual(middle.inputNotices, { accent: { tone: 'warning', text: ACCENT_NOTICE } });
  const high = await surface({ ground: 'surface', accent: slots.primary });
  assert.equal(high.surfaceAccentText, slots.primary);
  assert.deepEqual(high.inputNotices, {});
  slots.muted = slots.text!;
  assert.equal((await surface({ ground: 'surface' })).surfaceMuted, slots.text);
  delete slots.edge;
  assert.equal((await surface({ ground: 'surface' })).surfaceEdge, slots.text);
  const lead = await surface({ ground: 'lead', accent: '#657f99' });
  assert.equal(lead.surfacePaper, slots.primary, 'an accent choice does not replace the lead slot');
  slots['on-primary'] = '#657f99';
  assert.equal((await surface({ ground: 'lead', accent: '#657f99' })).surfaceInk, slots.surface);
});

test('unset accents try secondary, primary and text in order; explicit equal colours remain chosen', async () => {
  const slots: Record<string, string> = {
    primary: '#24364b', secondary: '#657f99', text: '#24364b', surface: '#f2e8cf', 'on-primary': '#f2e8cf',
  };
  const surface = surfaceFor({ tokens: { resolve: async (path) => slots[path.replace(/^\{color.semantic\.|\}$/g, '')] } });
  const values = { ground: 'surface', accent: '#24364b' };
  assert.equal((await surface(values, {}, [{ id: 'accent', isDirty: false }])).surfaceAccent, slots.secondary);
  assert.equal((await surface(values, {}, [{ id: 'accent', isDirty: true }])).surfaceAccent, slots.primary);
  slots.secondary = slots.surface!;
  assert.equal((await surface({ ground: 'surface' })).surfaceAccent, slots.primary);
  slots.primary = slots.surface!;
  assert.equal((await surface({ ground: 'surface' })).surfaceAccent, slots.text);
  const aliased = await surface({ ground: 'surface', spot: slots.surface }, { accent: 'spot' });
  assert.deepEqual(aliased.inputNotices, { spot: { tone: 'warning', text: ACCENT_NOTICE } });
});

test('strict grounds never blend when every unset accent candidate fails', async () => {
  const color = makeColorApi();
  const mix = color.mix;
  color.mix = (first, second, amount) => {
    assert.equal(first, second, 'normalization can only mix a colour with itself');
    assert.equal(amount, 0);
    return mix!(first, second, amount);
  };
  const surface = surfaceFor({ ...surfaceHost(), color });
  for (const ground of STRICT_GROUNDS) {
    const result = await surface({ ground });
    const dark = ground === 'surface' ? '#24364b' : '#f2e8cf';
    assert.equal(result.surfaceAccent, dark);
    assert.equal(result.surfaceAccentText, dark);
    assert.equal(result.surfaceInk, dark);
    assert.equal(result.surfaceOnAccent, ground === 'surface' ? '#f2e8cf' : '#24364b');
    assert.deepEqual(result.inputNotices, {});
  }
});

test('text on an accent fill uses the strongest palette ink even when the preferred ink passes', async () => {
  const slots: Record<string, string> = {
    primary: '#24364b', 'on-primary': '#d5d5d5', surface: '#f2e8cf', text: '#24364b',
  };
  const surface = surfaceFor({ tokens: { resolve: async (path) => slots[path.replace(/^\{color.semantic\.|\}$/g, '')] } });
  for (const ground of STRICT_GROUNDS) {
    const result = await surface({ ground, accent: slots.primary });
    assert.ok(makeColorApi().contrast(slots['on-primary']!, slots.primary!) >= 4.5);
    assert.equal(result.surfaceOnAccent, slots.surface);
  }
});

const LOW_CONTRAST = {
  color: { semantic: Object.fromEntries(
    ['primary', 'on-primary', 'secondary', 'surface', 'text', 'muted', 'edge']
      .map((slot) => [slot, { $type: 'color', $value: '#777777' }])
  ) },
};

test('low-contrast ink and accent warnings are returned together and clear on Brand tint', async () => {
  for (const id of SURFACE_IDS.filter((id) => id !== 'calendar-ics')) {
    const accent = id === 'logo-wall' ? 'inkColor' : 'accent';
    for (const ground of STRICT_GROUNDS) {
      const row = await censusTool(id, 'northwind', false, { ground }, COMMUNITY, async (runtime) => {
        assert.deepEqual(runtime.getNotices(), {
          ground: { tone: 'warning', text: INK_NOTICE },
          [accent]: { tone: 'warning', text: ACCENT_NOTICE },
        }, `${id}/${ground}`);
        assert.ok(!runtime.getHydrated().includes(INK_NOTICE));
        assert.ok(!runtime.getHydrated().includes(ACCENT_NOTICE));
        await runtime.setInput(accent, '#000000');
        assert.deepEqual(runtime.getNotices(), { ground: { tone: 'warning', text: INK_NOTICE } },
          'repairing the accent preserves the current ink warning');
        await runtime.setInput('ground', 'tint');
        assert.deepEqual(runtime.getNotices(), {}, `${id}: tint clears both notices`);
      }, LOW_CONTRAST);
      assert.deepEqual(row.errors, [], `${id}/${ground}`);
      assert.deepEqual(row.warnings.filter((message) => /notice/i.test(message)), [], id);
    }
  }
});

test('Calendar puts an accent-fill warning under ground and clears it on Brand tint', async () => {
  const slots = {
    primary: '#24364b', secondary: '#657f99', 'on-primary': '#f2e8cf', surface: '#f2e8cf',
    text: '#24364b', muted: '#24364b', edge: '#24364b',
  };
  const tokens = { color: { semantic: Object.fromEntries(Object.entries(slots)
    .map(([slot, value]) => [slot, { $type: 'color', $value: value }])) } };
  const row = await censusTool('calendar-ics', 'northwind', false, { ground: 'surface' }, COMMUNITY, async (runtime) => {
    assert.deepEqual(runtime.getNotices(), { ground: { tone: 'warning', text: ACCENT_NOTICE } });
    await runtime.setInput('ground', 'tint');
    assert.deepEqual(runtime.getNotices(), {});
  }, tokens);
  assert.deepEqual(row.errors, []);
  assert.deepEqual(row.outside, []);
  assert.deepEqual(row.warnings, []);
});

test('Calendar keeps the ink warning when both warnings would sit under ground', async () => {
  const row = await censusTool('calendar-ics', 'northwind', false, { ground: 'surface' }, COMMUNITY, undefined, LOW_CONTRAST);
  assert.deepEqual(row.errors, []);
  // An input shows one notice. Unreadable text matters more than a faint accent.
  assert.equal(row.notices.ground?.text, INK_NOTICE);
});

test('Booklet chooses colours independently for content, cover and back', async () => {
  for (const ground of STRICT_GROUNDS) {
    const row = await censusTool('multi-page-pdf', 'northwind', false, {
      ground, coverBg: '#24364b', backBg: '#f2e8cf',
    });
    assert.deepEqual(row.errors, []);
    assert.deepEqual(row.outside, []);
    const dom = new JSDOM(row.hydrated);
    try {
      const style = dom.window.document.querySelector<HTMLElement>('.mpdf-doc')!.style;
      assert.equal(style.getPropertyValue('--cover-ink'), '#f2e8cf');
      assert.equal(style.getPropertyValue('--cover-accent'), '#f2e8cf');
      assert.equal(style.getPropertyValue('--cover-accent-text'), '#f2e8cf');
      assert.equal(style.getPropertyValue('--back-ink'), '#24364b');
      assert.equal(style.getPropertyValue('--back-muted'), '#24364b');
      assert.equal(style.getPropertyValue('--back-accent'), '#24364b');
      assert.equal(style.getPropertyValue('--back-accent-text'), '#24364b');
      assert.equal(style.getPropertyValue('--accent'), ground === 'surface' ? '#24364b' : '#f2e8cf');
      assert.match(row.hydrated, /\.mpdf-page--cover \{ --accent: var\(--cover-accent\)/);
      assert.match(row.hydrated, /\.mpdf-page--back \{ --accent: var\(--back-accent\)/);
    } finally { dom.window.close(); }
  }
});

test('Booklet keeps notices from either page and clears them only after both are repaired', async () => {
  const row = await censusTool('multi-page-pdf', 'northwind', false, {
    ground: 'surface', accent: '#24364b', coverBg: '#24364b', backBg: '#24364b',
  }, COMMUNITY, async (runtime) => {
    const notice = { accent: { tone: 'warning', text: ACCENT_NOTICE } };
    assert.deepEqual(runtime.getNotices(), notice);
    await runtime.setInput('coverBg', '#f2e8cf');
    assert.deepEqual(runtime.getNotices(), notice, 'back warning survives a repaired cover');
    await runtime.setInput('backBg', '#f2e8cf');
    assert.deepEqual(runtime.getNotices(), {});
    await runtime.setInput('coverBg', '#24364b');
    assert.deepEqual(runtime.getNotices(), notice, 'cover warning survives a readable back');
  });
  assert.deepEqual(row.errors, []);
});

test('the Accent notice reaches each declared control and clears after repair or Brand tint', async () => {
  for (const id of SURFACE_IDS.filter((id) => id !== 'calendar-ics')) {
    const accent = id === 'logo-wall' ? 'inkColor' : 'accent';
    const row = await censusTool(id, 'northwind', false, { ground: 'surface', [accent]: '#f2e8cf' }, COMMUNITY, async (runtime) => {
      assert.deepEqual(runtime.getNotices(), { [accent]: { tone: 'warning', text: ACCENT_NOTICE } }, id);
      assert.ok(!runtime.getHydrated().includes(ACCENT_NOTICE), 'notices stay out of artwork');
      await runtime.setInput(accent, '#24364b');
      assert.deepEqual(runtime.getNotices(), {}, `${id}: repaired`);
      await runtime.setInput(accent, '#f2e8cf');
      assert.equal(runtime.getNotices()[accent]?.text, ACCENT_NOTICE);
      await runtime.setInput('ground', 'tint');
      assert.deepEqual(runtime.getNotices(), {}, `${id}: tint`);
    });
    assert.deepEqual(row.errors, [], id);
    assert.deepEqual(row.warnings.filter((message) => /notice/i.test(message)), [], id);
  }
});

interface StrictAllowance {
  id: string;
  system: SystemId;
  ground: typeof STRICT_GROUNDS[number];
  colour: string;
  paths: string[];
  reason: string;
}
const STRICT_ALLOWLIST = JSON.parse(readFileSync(new URL('./fixtures/tool-surface-allowlist.json', import.meta.url), 'utf8')) as StrictAllowance[];

test('all 15 tools have zero unallowlisted hook colours on Surface, Lead and Ink', async () => {
  assert.equal(SURFACE_IDS.length, 15);
  const used = new Set<StrictAllowance>();
  for (const id of SURFACE_IDS) for (const ground of STRICT_GROUNDS) for (const system of Object.keys(SYSTEMS) as SystemId[]) {
    const row = await censusTool(id, system, true, { ground });
    assert.deepEqual(row.errors, [], `${id}/${ground}/${system}`);
    assert.equal(row.returned, true);
    const remaining = row.outside.filter((use) => {
      const entry = STRICT_ALLOWLIST.find((entry) => entry.id === id && entry.system === system && entry.ground === ground && entry.colour === use.colour && entry.paths.includes(use.path));
      if (entry) { assert.ok(entry.reason.trim()); used.add(entry); }
      return !entry;
    });
    assert.deepEqual(remaining, [], `${id}/${ground}/${system}`);
  }
  assert.equal(used.size, STRICT_ALLOWLIST.length, 'remove stale colour allowances');
});
