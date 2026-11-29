// SPDX-License-Identifier: MPL-2.0
/** Plan 378. Manifest-default hook colours only; no export or product changes.
 * Baseline counts are distinct colours per tool and system, after the allowlist.
 * Lower the stored count when a tool improves. Never raise a count to pass.
 * The report is opt-in: LOLLY_PALETTE_CENSUS_REPORT=1 node --test "tests/tool-palette-census.test.ts"
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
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
  certificate: [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'deck-studio': [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
  'link-card': [{ message: MISSING_LOGO, reason: 'The census supplies colour tokens and no catalog logo files.' }],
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

type Surface = Record<string, string>;
type SurfaceHost = {
  color?: ReturnType<typeof makeColorApi>;
  tokens?: { resolve?: (path: string) => Promise<unknown>; get?: () => Promise<ReturnType<typeof createTokenSet>> };
};
function surfaceFor(host: SurfaceHost) {
  const source = readFileSync(new URL('_shared/tool-surface.js', COMMUNITY), 'utf8');
  return new Function('host', `${source}; return toolSurface;`)(host) as (
    values: Record<string, unknown>, aliases?: Record<string, string>
  ) => Promise<Surface>;
}
const surfaceHost = (): SurfaceHost => ({
  color: makeColorApi(),
  tokens: { resolve: async (path) => createTokenSet(TWO_COLOUR).resolve(path) },
});

test('toolSurface: current Brand tint output is pinned independently of the tools', async () => {
  assert.deepEqual(await surfaceFor(surfaceHost())({}), {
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
