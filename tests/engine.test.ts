// SPDX-License-Identifier: MPL-2.0
/**
 * Engine contract tests.
 *
 * Run with: node --test tests/engine.test.js
 * No test framework - uses node:test built-in.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { validateManifest } from '../engine/src/validate.ts';
import { parseUrlState, serializeUrlState, serializeHdr, RESERVED, CUTS_MAX, cutTime, parseVideoParams, hasVideoParams, VIDEO_CODEC_STRINGS, readPartnerKitAttachment, formatPartnerKitParam } from '../engine/src/url-mode.ts';
import type { DepthSetting } from '../engine/src/url-mode.ts';
import { imprintDefaultOn, isImprintFormat } from '../engine/src/provenance-defaults.ts';
import { parseFrameAddress, selectFramePage } from '../engine/src/frame-address.ts';
import { buildInputModel, updateInput, modelToValues, tokenBindingsOf } from '../engine/src/inputs.ts';
import { hydrate, annotateTemplate, resolvePaintBindings } from '../engine/src/template.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { textModeFor } from '../engine/src/export-text-report.ts';
import { LANGS, LANG_META, sortedLangs } from '../engine/src/lang.ts';

// ─── validate ──────────────────────────────────────────────────────────────

test('validate: accepts a well-formed minimal manifest', () => {
  const manifest: any = {
    id: 'test-tool',
    name: 'Test',
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'official',
    render: { width: 800, height: 600, formats: ['png'] },
    inputs: [],
  };
  const { valid, errors } = validateManifest(manifest);
  assert.equal(valid, true, JSON.stringify(errors));
});

test('validate: rejects manifest missing required fields', () => {
  const { valid, errors } = validateManifest({ id: 'x' });
  assert.equal(valid, false);
  assert.ok(errors.length > 0);
});

test('validate: rejects invalid id format', () => {
  const manifest: any = {
    id: 'Bad ID With Spaces',
    name: 'X',
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'official',
    render: { width: 1, height: 1, formats: ['png'] },
    inputs: [],
  };
  const { valid } = validateManifest(manifest);
  assert.equal(valid, false);
});

test('validate: rejects unknown status', () => {
  const manifest: any = {
    id: 'x',
    name: 'X',
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'made-up-status',
    render: { width: 1, height: 1, formats: ['png'] },
    inputs: [],
  };
  const { valid } = validateManifest(manifest);
  assert.equal(valid, false);
});

// ─── url-mode ───────────────────────────────────────────────────────────────

const SAMPLE_MANIFEST: any = {
  inputs: [
    { id: 'heading', type: 'text' },
    { id: 'count', type: 'number' },
    { id: 'enabled', type: 'boolean' },
    { id: 'logo', type: 'asset' },
  ],
};

test('url-mode: parses text, number, boolean, asset', () => {
  const { values }: any = parseUrlState(
    'heading=Hello&count=42&enabled=1&logo=suse/logo/primary',
    SAMPLE_MANIFEST,
  );
  assert.equal(values.heading, 'Hello');
  assert.equal(values.count, 42);
  assert.equal(values.enabled, true);
  assert.deepEqual(values.logo, { source: 'library', id: 'suse/logo/primary', _unresolved: true });
});

test('url-mode: ignores unknown params (forward-compat)', () => {
  const { values }: any = parseUrlState('heading=Hi&unknownParam=ignore', SAMPLE_MANIFEST);
  assert.equal(values.heading, 'Hi');
  assert.equal(values.unknownParam, undefined);
});

test('url-mode: reserved params extracted separately', () => {
  // `format` carries the output format; `export` is a presence flag that
  // triggers an immediate download. They are distinct reserved params and
  // never leak into `values`.
  const state = parseUrlState('heading=Hi&format=png&export&slot=my-save', SAMPLE_MANIFEST);
  assert.equal(state.values.heading, 'Hi');
  assert.equal(state.values.export, undefined);
  assert.equal(state.format, 'png');
  assert.equal(state.export, true);
  assert.equal(state.slot, 'my-save');
});

test('url-mode: width/height/unit/dpi extracted; junk unit ignored', () => {
  const s = parseUrlState('heading=Hi&w=210&h=297&unit=mm&dpi=300', SAMPLE_MANIFEST);
  assert.equal(s.width, 210);
  assert.equal(s.height, 297);
  assert.equal(s.unit, 'mm');
  assert.equal(s.dpi, 300);
  assert.equal(s.values.unit, undefined); // reserved - never a value
  // Invalid unit → null (caller falls back to px); long form width=/height= work too.
  const s2 = parseUrlState('width=800&height=600&unit=furlong', SAMPLE_MANIFEST);
  assert.equal(s2.width, 800);
  assert.equal(s2.unit, null);
});

test('url-mode: serialize emits unit/dpi/w/h, omits px', () => {
  const qs = serializeUrlState([], { width: 210, height: 297, unit: 'mm', dpi: 300 });
  const p = new URLSearchParams(qs);
  assert.equal(p.get('w'), '210');
  assert.equal(p.get('h'), '297');
  assert.equal(p.get('unit'), 'mm');
  assert.equal(p.get('dpi'), '300');
  // px is the default - not emitted.
  assert.equal(new URLSearchParams(serializeUrlState([], { unit: 'px' })).has('unit'), false);
});

test('url-mode: profile is a reserved export param', () => {
  // The CMYK press condition for pdf-cmyk rides as a reserved `profile` param - 
  // extracted, never leaked into values, and round-trips through serialize.
  const s = parseUrlState('heading=Hi&format=pdf-cmyk&profile=swop', SAMPLE_MANIFEST);
  assert.equal(s.profile, 'swop');
  assert.equal(s.values.profile, undefined);          // reserved - never a value
  assert.equal(parseUrlState('heading=Hi', SAMPLE_MANIFEST).profile, null);
  const qs = serializeUrlState([], { profile: 'fogra51' });
  assert.equal(new URLSearchParams(qs).get('profile'), 'fogra51');
});

test('url-mode: _finish round-trips a finish plate request, never an input', () => {
  const on = parseUrlState('heading=Hi&_finish=foil:dark:50', SAMPLE_MANIFEST);
  assert.deepEqual(on.finish, { kind: 'foil', from: 'dark', threshold: 50 });
  assert.equal((on.values as Record<string, unknown>)._finish, undefined);
  // Absent, empty or unreadable is no finish: a typo never writes a plate.
  for (const q of ['heading=Hi', 'heading=Hi&_finish=', 'heading=Hi&_finish=1', 'heading=Hi&_finish=gold', 'heading=Hi&_finish=foil:colour']) {
    assert.equal(parseUrlState(q, SAMPLE_MANIFEST).finish, null, q);
  }
  const get = (opts: Parameters<typeof serializeUrlState>[1]) => new URLSearchParams(serializeUrlState([], opts)).get('_finish');
  assert.equal(get({ finish: on.finish }), 'foil:dark:50');
  assert.equal(get({ finish: 'SPOT-UV:colour:20:#FF8800' }), 'spot-uv:colour:20:ff8800');
  assert.equal(get({ finish: { kind: 'emboss', from: 'whole', threshold: 12 } }), 'emboss');
  // The default writes nothing, so every existing link keeps its bytes.
  assert.equal(serializeUrlState([], { finish: null }), '');
  assert.equal(serializeUrlState([], { finish: 'nonsense' }), '');
});

test('url-mode: _spots=process is an opt-in export choice, never an input', () => {
  const on = parseUrlState('heading=Hi&_spots=process', SAMPLE_MANIFEST);
  assert.equal(on.spots, 'process');
  assert.equal((on.values as Record<string, unknown>)._spots, undefined);
  assert.equal(parseUrlState('heading=Hi&_spots=PROCESS', SAMPLE_MANIFEST).spots, 'process');
  // Absent, empty or anything else keeps the named spot plates: a typo never flattens inks.
  for (const q of ['heading=Hi', 'heading=Hi&_spots=', 'heading=Hi&_spots=1', 'heading=Hi&_spots=keep']) {
    assert.equal(parseUrlState(q, SAMPLE_MANIFEST).spots, null, q);
  }
  assert.equal(new URLSearchParams(serializeUrlState([], { spots: 'process' })).get('_spots'), 'process');
  // The default writes nothing, so every existing link keeps its bytes.
  assert.equal(serializeUrlState([], {}), '');
  assert.equal(serializeUrlState([], { spots: null }), '');
  assert.equal(serializeUrlState([], { spots: 'keep' }), '');
});

test('url-mode: _kit carries a partner kit attachment, and only one that reads', () => {
  const on = parseUrlState('heading=Hi&_kit=inst%2F5b2e-Q_x%402', SAMPLE_MANIFEST);
  assert.deepEqual(on.partnerKit, { id: 'inst/5b2e-Q_x', revision: 2 });
  assert.equal((on.values as Record<string, unknown>)._kit, undefined, 'a reserved param is never an input');
  assert.deepEqual(parseUrlState('_kit=lolly/kits/acme@12', SAMPLE_MANIFEST).partnerKit, { id: 'lolly/kits/acme', revision: 12 });
  for (const q of ['heading=Hi', '_kit=', '_kit=inst/x', '_kit=inst/x@', '_kit=inst/x@0', '_kit=inst/x@-1', '_kit=inst/x@1.5', '_kit=inst/x@01',
    '_kit=inst/x@99999999', '_kit=@2', '_kit=inst/../x@2', '_kit=/inst/x@2', '_kit=https://e.com/k@2', '_kit=inst/x?v=1@2']) {
    assert.equal(parseUrlState(q, SAMPLE_MANIFEST).partnerKit, null, q);
  }
  const link = new URLSearchParams(serializeUrlState([], { partnerKit: { id: 'inst/5b2e', revision: 2 } }));
  assert.equal(link.get('_kit'), 'inst/5b2e@2');
  assert.deepEqual(parseUrlState(link.toString(), SAMPLE_MANIFEST).partnerKit, { id: 'inst/5b2e', revision: 2 }, 'a written link reads back');
  assert.equal(serializeUrlState([], {}), '', 'no attachment, no param');
  assert.equal(serializeUrlState([], { partnerKit: { id: 'inst/x', revision: 0 } }), '', 'an attachment that does not read writes nothing');
  assert.deepEqual(readPartnerKitAttachment({ id: 'inst/x', revision: 3, extra: true }), { id: 'inst/x', revision: 3 });
  for (const v of [null, 'inst/x@3', [], { id: 'inst/x' }, { id: 'inst/x', revision: '3' }, { id: 'x'.repeat(201), revision: 1 }]) assert.equal(readPartnerKitAttachment(v), null);
  assert.equal(formatPartnerKitParam({ id: 'inst/x', revision: 7 }), 'inst/x@7');
  assert.equal(formatPartnerKitParam({ id: 'inst/x', revision: 1.5 }), null);
  assert.equal(readPartnerKitAttachment(Object.create({ id: 'inst/x', revision: 2 })), null, 'inherited fields are not the record\'s');
});

test('url-mode: _text accepts outline and live across vector formats, never as an input', () => {
  const on = parseUrlState('heading=Hi&_text=outline', SAMPLE_MANIFEST);
  assert.equal(on.text, 'outline');
  assert.equal((on.values as Record<string, unknown>)._text, undefined);
  assert.equal(parseUrlState('heading=Hi&_text= Outline ', SAMPLE_MANIFEST).text, 'outline');
  assert.equal(parseUrlState('heading=Hi&_text=live', SAMPLE_MANIFEST).text, 'live');
  assert.equal(parseUrlState('heading=Hi&_text= LIVE ', SAMPLE_MANIFEST).text, 'live');
  // Absent, empty or any other value keeps each format's default.
  for (const q of ['heading=Hi', 'heading=Hi&_text=', 'heading=Hi&_text=1', 'heading=Hi&_text=embed']) {
    assert.equal(parseUrlState(q, SAMPLE_MANIFEST).text, null, q);
  }
});

test('export-text-report: textModeFor matches the plan 383 table', () => {
  // SVG: outlines by default and on outline; live keeps <text>.
  assert.deepEqual(textModeFor('svg'), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('svg', null, false), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('svg', null, true), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('svg', 'outline'), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('svg', 'live'), { mode: 'live', outline: false });
  // PDF & PDF-CMYK: embed by default and on live; outline on outline or convertPaths=true.
  for (const fmt of ['pdf', 'pdf-cmyk']) {
    assert.deepEqual(textModeFor(fmt), { mode: 'embed', outline: false });
    assert.deepEqual(textModeFor(fmt, null, false), { mode: 'embed', outline: false });
    assert.deepEqual(textModeFor(fmt, 'live'), { mode: 'embed', outline: false });
    assert.deepEqual(textModeFor(fmt, 'outline'), { mode: 'outline', outline: true });
    assert.deepEqual(textModeFor(fmt, null, true), { mode: 'outline', outline: true });
  }
  // EMF: live by default and on live; outline on outline or convertPaths=true.
  assert.deepEqual(textModeFor('emf'), { mode: 'live', outline: false });
  assert.deepEqual(textModeFor('emf', 'live'), { mode: 'live', outline: false });
  assert.deepEqual(textModeFor('emf', 'outline'), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('emf', null, true), { mode: 'outline', outline: true });
  // Geometry-only formats: always outline, and refuse live with a message.
  for (const fmt of ['eps', 'eps-cmyk', 'dxf', 'wmf']) {
    assert.deepEqual(textModeFor(fmt), { mode: 'outline', outline: true });
    assert.deepEqual(textModeFor(fmt, 'outline'), { mode: 'outline', outline: true });
    const refused = textModeFor(fmt, 'live');
    assert.equal(refused.mode, 'outline');
    assert.equal(refused.outline, true);
    assert.ok(refused.refused?.includes('--text=live'));
  }
});

test('url-mode: RESERVED set matches the documented reserved-param list', () => {
  // Mirrors the header doc-comment in engine/src/url-mode.js AND the table in
  // docs/url-parameters.md. The docs aren't programmatically importable, so this inline
  // list is the guard: if you add/remove a reserved param, update all three.
  const documented = [
    'open', 'format', 'export', 'copy', 'full', 'iframe', 'options', 'slot', 'output', 'filename',
    '_v', 'width', 'w', 'height', 'h', 'unit', 'dpi', 'profile', 'password',
    'bleed', 'marks', 'c2pa', 'imprint', 'durable', 'meta', 'hdr', 'depth', 'cuts', 'sampletimes', 'motionblur', 'seqrange', 'lang', 'designv', 'ds', 'nostage', 'template', 'preset', 'present', 's', 'kiosk', 'z', 'zx',
    'fps', 'seconds', 'wait', 'codec', 'vq', 'emoji', 'emojifx', 'emojistyle', 'licence',
    // The theme choice per token group (plan 291 M4, E24), JSON such as `{"":"dark"}`.
    '_themes',
    // The design-system record toggle (plans/319): `_madewith=0` leaves it out.
    '_madewith',
    // Print declared spot inks as their process builds in the CMYK formats: `_spots=process`.
    '_spots',
    // A finish plate for the Print PDF, worked out from the artwork: `_finish=foil:dark:50`.
    '_finish',
    // The partner kit a piece carries as a guest (plans/82 M8): `_kit=<id>@<revision>`.
    '_kit',
    // Draw EMF text as vector outlines: `_text=outline`.
    '_text',
    '_comm',
    'member',
    '_output',
    '_bg',
    '_channel',
  ];
  assert.deepEqual([...RESERVED].sort(), [...documented].sort());

  // ...and the user-facing table in docs/url-parameters.md is checked mechanically, not
  // by hope: every reserved name must appear as a row key there (first cell, e.g.
  // "| `width` / `w` | web + CLI | …"), so adding a param without documenting it
  // fails here rather than shipping an undocumented control.
  const md = readFileSync(new URL('../docs/url-parameters.md', import.meta.url), 'utf8');
  const rowKeys = new Set<string>();
  for (const line of md.split('\n')) {
    const m = /^\|\s*(`[^|]+?)\s*\|/.exec(line);
    if (!m) continue;
    for (const k of m[1]!.matchAll(/`([^`]+)`/g)) rowKeys.add(k[1]!);
  }
  const undocumented = [...RESERVED].filter(k => !rowKeys.has(k));
  assert.deepEqual(undocumented, [], `reserved params with no docs/url-parameters.md row: ${undocumented.join(', ')}`);
  // Negative control: the scan is genuinely reading rows, not matching anything - 
  // a name that is not a reserved param has no row key either.
  assert.equal(rowKeys.has('depth'), true);
  assert.equal(rowKeys.has('bitdepth'), false);
});

test('url-mode: the `_` prefix is a reserved namespace, skipped before input matching', () => {
  // Plan 171 (the freeze-day break): a future reserved param minted as `_name` must
  // read as an unknown control on THIS engine - never as a tool input - and the
  // validator refuses `_`-prefixed input ids/urlKeys, so both sides of the contract
  // hold. `_v` (already reserved) is the founding member.
  const s = parseUrlState('_future=1&_v=2.0.0&heading=Hi', SAMPLE_MANIFEST);
  assert.equal(s.values._future, undefined);
  assert.equal(s.values.heading, 'Hi');
  assert.equal(s.version, '2.0.0');
});

test('url-mode: _madewith is the design-system record toggle, on by default (plans/319)', () => {
  // Minted under the `_` prefix rule, so it can never collide with a tool input.
  assert.equal(parseUrlState('heading=Hi', SAMPLE_MANIFEST).madeWith, null);
  for (const off of ['0', 'off', 'false', 'no']) {
    const s = parseUrlState(`heading=Hi&_madewith=${off}`, SAMPLE_MANIFEST);
    assert.equal(s.madeWith, false, off);
    assert.equal(s.values._madewith, undefined, 'reserved - never a tool input');
  }
  assert.equal(parseUrlState('_madewith=1', SAMPLE_MANIFEST).madeWith, true);
  // Only the opt-out travels: the default state writes nothing.
  assert.equal(new URLSearchParams(serializeUrlState([], { madeWith: false })).get('_madewith'), '0');
  assert.equal(new URLSearchParams(serializeUrlState([], { madeWith: true })).has('_madewith'), false);
  assert.equal(new URLSearchParams(serializeUrlState([], {})).has('_madewith'), false);
});

test('url-mode: designv is the design-system version override, read-only', () => {
  // plans/97 section 6a. Carried verbatim: only the caller knows which versions the
  // device holds, so url-mode extracts the string and the ladder in
  // design-version.ts decides what it means.
  const s = parseUrlState('heading=Hi&designv=jupiter', SAMPLE_MANIFEST);
  assert.equal(s.designVersion, 'jupiter');
  assert.equal(s.values.designv, undefined);         // reserved - never a tool input
  assert.equal(parseUrlState('designv=latest', SAMPLE_MANIFEST).designVersion, 'latest');

  // Absent (and empty) read as null, which is the "no override" rung of the
  // ladder - so a link written before versions existed resolves exactly as before.
  assert.equal(parseUrlState('heading=Hi', SAMPLE_MANIFEST).designVersion, null);
  assert.equal(parseUrlState('designv=', SAMPLE_MANIFEST).designVersion, null);

  // NEVER serialised. A share link that pinned its recipient to a version of a
  // design system they don't have would resolve to something else on their device
  // anyway; worse, it would silently freeze their own system out of their render.
  assert.equal(new URLSearchParams(serializeUrlState([], {})).has('designv'), false);
});

test('url-mode: ds is the design-system override, read-only (plans/186)', () => {
  // The sibling of designv, one rung up: designv names a version, ds names the
  // system that version belongs to. Validated against the id grammar here, because
  // an id that could not name a namespace can never name a system either; whether
  // the device HOLDS that system is the caller's question, so a valid unknown id
  // is carried through and falls back to the active one there.
  const s = parseUrlState('heading=Hi&ds=acme', SAMPLE_MANIFEST);
  assert.equal(s.designSystem, 'acme');
  assert.equal(s.values.ds, undefined);              // reserved - never a tool input
  assert.equal(parseUrlState('ds=acme-2026', SAMPLE_MANIFEST).designSystem, 'acme-2026');

  // Absent, empty and junk all read as null, which is "no override" - so a link
  // written before design systems could be told apart resolves exactly as before.
  assert.equal(parseUrlState('heading=Hi', SAMPLE_MANIFEST).designSystem, null);
  assert.equal(parseUrlState('ds=', SAMPLE_MANIFEST).designSystem, null);
  assert.equal(parseUrlState('ds=Acme%202026', SAMPLE_MANIFEST).designSystem, null);
  assert.equal(parseUrlState('ds=user%2Fds%2Facme', SAMPLE_MANIFEST).designSystem, null);

  // NEVER serialised, the designv rule verbatim: a link must not pin its recipient
  // to a design system that isn't theirs.
  assert.equal(new URLSearchParams(serializeUrlState([], {})).has('ds'), false);
});

test('url-mode: s is the deck state address, carried verbatim (plan 112)', () => {
  // `s` was reserved with M1; the still-export filter is what made it engine-visible,
  // so it is now a typed UrlState field. Verbatim: what "2" or "slide1" resolves to is
  // a question about the pages a render produced, which url-mode cannot know.
  const s = parseUrlState('heading=Hi&s=2', SAMPLE_MANIFEST);
  assert.equal(s.slide, '2');
  assert.equal(s.values.s, undefined);                // reserved - never a tool input
  assert.equal(parseUrlState('s=slide1', SAMPLE_MANIFEST).slide, 'slide1');
  assert.equal(parseUrlState('s=2.3', SAMPLE_MANIFEST).slide, '2.3');   // build suffix survives whole
  // Absent and empty both read as "no address" ⇒ every page exports, unchanged.
  assert.equal(parseUrlState('heading=Hi', SAMPLE_MANIFEST).slide, null);
  assert.equal(parseUrlState('s=', SAMPLE_MANIFEST).slide, null);
});

test('frame-address: parseFrameAddress - position vs id vs build step', () => {
  // Nothing addressed ⇒ null, so a caller can tell "no filter" from "filter matched nothing".
  assert.equal(parseFrameAddress(null), null);
  assert.equal(parseFrameAddress(undefined), null);
  assert.equal(parseFrameAddress(''), null);
  assert.equal(parseFrameAddress('   '), null);
  assert.equal(parseFrameAddress('.3'), null, 'a bare build suffix addresses no slide');

  // Digits = 1-based position; anything else = a frame id.
  assert.deepEqual(parseFrameAddress('2'), { position: 2, id: null, build: null, raw: '2' });
  assert.deepEqual(parseFrameAddress('slide1'), { position: null, id: 'slide1', build: null, raw: 'slide1' });
  // `.N` is a 1-based build threshold on either form; `.0` and junk are meaningless.
  assert.deepEqual(parseFrameAddress('2.3'), { position: 2, id: null, build: 3, raw: '2.3' });
  assert.deepEqual(parseFrameAddress('slide1.2'), { position: null, id: 'slide1', build: 2, raw: 'slide1.2' });
  assert.equal(parseFrameAddress('2.0')!.build, null);
  assert.equal(parseFrameAddress('2.x')!.build, null);
  // A ULID is an id like any other, and `s=0` is a POSITION (1-based), not an id -
  // reading it as an id would match a frame literally named "0".
  assert.equal(parseFrameAddress('01J8ZQ0000000000000000000A')!.id, '01J8ZQ0000000000000000000A');
  assert.deepEqual(parseFrameAddress('0'), { position: 0, id: null, build: null, raw: '0' });
});

test('frame-address: selectFramePage - the still-export filter both shells apply', () => {
  const pages = ['slide1', 'slide2', 'slide3'];

  // No address ⇒ 'none' ⇒ the whole fan-out, byte-identical to before the filter existed.
  assert.deepEqual(selectFramePage(pages, null), { kind: 'none' });
  assert.deepEqual(selectFramePage(pages, ''), { kind: 'none' });

  // Positional counts pages from 1; id matches wherever it sits (reorder-proof).
  assert.equal((selectFramePage(pages, '2') as { index: number }).index, 1);
  assert.equal((selectFramePage(pages, 'slide3') as { index: number }).index, 2);
  assert.equal((selectFramePage(pages, 'slide1') as { index: number }).index, 0);
  // A build step selects the same page - a still export shows every build.
  assert.equal((selectFramePage(pages, '2.3') as { index: number }).index, 1);

  // Out of range / unknown id / a document with no pages: 'unmatched', never a
  // silent fall back to page 1. The web keeps the fan-out and warns; the CLI refuses.
  assert.equal(selectFramePage(pages, '4').kind, 'unmatched');
  assert.equal(selectFramePage(pages, '0').kind, 'unmatched');
  assert.equal(selectFramePage(pages, 'nope').kind, 'unmatched');
  assert.equal(selectFramePage([], '1').kind, 'unmatched');
  assert.equal(selectFramePage([], null).kind, 'none');

  // A paged tool that stamps no frame ids still answers a positional address.
  const unstamped = [null, null, undefined];
  assert.equal((selectFramePage(unstamped, '3') as { index: number }).index, 2);
  assert.equal(selectFramePage(unstamped, 'slide1').kind, 'unmatched');
});

test('url-mode: depth param - requested export bit depth (8/16/float/auto)', () => {
  const tool = { inputs: [], render: {} };
  const depth = (qs: string): DepthSetting => parseUrlState(qs, tool).depth;

  // Absent ⇒ 'auto' - the default IS the contract, so a link without `depth`
  // behaves exactly as it did before the param existed.
  assert.equal(depth(''), 'auto');

  // The four accepted spellings, case- and whitespace-insensitive (URL-encoding
  // artefacts are not errors). 8/16 come back as NUMBERS, float/auto as strings.
  assert.equal(depth('depth=8'), 8);
  assert.equal(depth('depth=16'), 16);
  assert.equal(depth('depth=float'), 'float');
  assert.equal(depth('depth=auto'), 'auto');
  assert.equal(depth('depth=FLOAT'), 'float');
  assert.equal(depth('depth=%2016%20'), 16);

  // Junk NEVER throws and never invents a depth - it degrades to 'auto', like
  // `cuts`→1 and an unrecognized `unit`→null. '32'/'10' are plausible-looking but
  // unsupported, and the prototype-key cases are why the whitelist is a Map.
  for (const raw of ['', '32', '10', '0', '-8', '8.5', 'deep', 'true', 'NaN', 'Infinity',
                     'constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    assert.equal(depth(`depth=${encodeURIComponent(raw)}`), 'auto', raw);
  }

  // Reserved - never mistaken for a tool input, and never leaks into values.
  assert.equal('depth' in parseUrlState('depth=16', tool).values, false);

  // Serialize: only a real request writes the param; 'auto'/absent/junk stay off
  // the link, and a written value round-trips back to the same setting.
  assert.equal(serializeUrlState([], {}), '');
  assert.equal(serializeUrlState([], { depth: 'auto' }), '');
  assert.equal(serializeUrlState([], { depth: '32' }), '');
  assert.equal(serializeUrlState([], { depth: 16 }), 'depth=16');
  assert.equal(serializeUrlState([], { depth: 'float' }), 'depth=float');
  assert.equal(parseUrlState(serializeUrlState([], { depth: 8 }), tool).depth, 8);
});

test('url-mode: cuts param - contact-sheet frame count parse', () => {
  const tool = { inputs: [], render: {} };
  const cuts = (qs: string): number => parseUrlState(qs, tool).cuts;

  // The default IS the contract: no param ⇒ 1 ⇒ the single playhead frame, so a
  // link without `cuts` behaves exactly as it did before the param existed.
  assert.equal(cuts(''), 1);
  assert.equal(cuts('cuts=1'), 1);

  // Ordinary values pass through untouched, right up to the ceiling.
  assert.equal(cuts('cuts=2'), 2);
  assert.equal(cuts('cuts=6'), 6);
  assert.equal(cuts(`cuts=${CUTS_MAX}`), CUTS_MAX);
  // Surrounding whitespace is a URL-encoding artefact, not an error.
  assert.equal(cuts('cuts=%206%20'), 6);

  // Hostile / nonsense input NEVER throws and never escapes the 1…CUTS_MAX band.
  for (const raw of ['', 'abc', '0', '-1', '-99', 'NaN', 'Infinity', '-Infinity', 'null', '1e-9', '.']) {
    assert.equal(cuts(`cuts=${encodeURIComponent(raw)}`), 1, raw);
  }
  // Over the ceiling clamps (a legible "lots" intent), rather than falling back.
  assert.equal(cuts('cuts=65'), CUTS_MAX);
  assert.equal(cuts('cuts=100000'), CUTS_MAX);
  assert.equal(cuts('cuts=1e9'), CUTS_MAX);
  // Fractions truncate toward zero - 1.9 is still one frame, 2.9 is two.
  assert.equal(cuts('cuts=1.9'), 1);
  assert.equal(cuts('cuts=2.9'), 2);
  assert.equal(cuts('cuts=0.5'), 1);

  // Reserved: never mistaken for a tool input.
  assert.equal('cuts' in parseUrlState('cuts=6', tool).values, false);
});

test('url-mode: cuts param serialize round-trip', () => {
  const tool = { inputs: [], render: {} };
  // 1 is the default - writing it would be noise on every link.
  assert.equal(serializeUrlState([], {}), '');
  assert.equal(serializeUrlState([], { cuts: 1 }), '');
  assert.equal(serializeUrlState([], { cuts: 6 }), 'cuts=6');
  // A serialised link can never carry a value the parser would reject.
  assert.equal(serializeUrlState([], { cuts: 0 }), '');
  assert.equal(serializeUrlState([], { cuts: -3 }), '');
  assert.equal(serializeUrlState([], { cuts: Number.NaN }), '');
  // Infinity is junk, not "lots" - it degrades to the default on both sides.
  assert.equal(serializeUrlState([], { cuts: Number.POSITIVE_INFINITY }), '');
  assert.equal(serializeUrlState([], { cuts: 1000 }), `cuts=${CUTS_MAX}`);
  assert.equal(parseUrlState(serializeUrlState([], { cuts: 6 }), tool).cuts, 6);
});

test('url-mode: cutTime samples midpoints, never endpoints', () => {
  // 6 cuts of a 12s sequence → 1s, 3s, 5s, 7s, 9s, 11s (the docs' worked example).
  const ts: number[] = Array.from({ length: 6 }, (_, i) => cutTime(12000, i, 6));
  assert.deepEqual(ts, [1000, 3000, 5000, 7000, 9000, 11000]);
  const at = (i: number): number => ts[i] as number;
  // Never t=0 (enter transition still at alpha 0) and never t=duration (all clips ended).
  assert.ok(at(0) > 0);
  assert.ok(at(ts.length - 1) < 12000);
  // Equal intervals, and symmetric about the middle.
  assert.equal(at(1) - at(0), at(5) - at(4));
  // The default case: one cut lands dead centre of the sequence.
  assert.equal(cutTime(10000, 0, 1), 5000);
  // Degenerate durations are a 0, not a NaN.
  assert.equal(cutTime(0, 0, 4), 0);
  assert.equal(cutTime(Number.NaN, 0, 4), 0);
  assert.equal(cutTime(1000, 0, 0), 0);
});

test('url-mode: c2pa param - on/off + lifetime parse', () => {
  const tool = { inputs: [], render: {} };
  // Absent → null so callers fall back to the tool's render.c2pa default.
  assert.equal(parseUrlState('', tool).c2pa, null);
  // A valid lifetime turns it on with that many days.
  assert.deepEqual(parseUrlState('c2pa=90', tool).c2pa, { on: true, days: 90 });
  assert.deepEqual(parseUrlState('c2pa=30', tool).c2pa, { on: true, days: 30 });
  // Bare/1 → on at the default (days null = "use the shell/CA default").
  assert.deepEqual(parseUrlState('c2pa=1', tool).c2pa, { on: true, days: null });
  assert.deepEqual(parseUrlState('c2pa=', tool).c2pa, { on: true, days: null });
  // Off-menu lifetime is on-but-defaulted, never a rogue window.
  assert.deepEqual(parseUrlState('c2pa=999', tool).c2pa, { on: true, days: null });
  // Explicit off overrides a render.c2pa default.
  assert.deepEqual(parseUrlState('c2pa=off', tool).c2pa, { on: false, days: null });
  assert.deepEqual(parseUrlState('c2pa=0', tool).c2pa, { on: false, days: null });
  // c2pa is reserved - never mistaken for a tool input.
  assert.equal('c2pa' in parseUrlState('c2pa=90', tool).values, false);
});

test('url-mode: c2pa param serialize round-trip', () => {
  assert.equal(serializeUrlState([], { c2pa: true, c2paDays: 90 }), 'c2pa=90');
  assert.equal(serializeUrlState([], { c2pa: true }), 'c2pa=1');            // on, default lifetime
  assert.equal(serializeUrlState([], { c2pa: true, c2paDays: 12 }), 'c2pa=1'); // off-menu → default marker
  assert.equal(serializeUrlState([], { c2pa: false }), 'c2pa=off');
  assert.equal(serializeUrlState([], {}), '');                              // absent → nothing
});

test('url-mode: imprint param - default-on parse/serialize round-trip', () => {
  const tool = { inputs: [], render: {} };

  // Invariant 1: no `imprint` param → parses as null (absent), and a raster
  // export applies the mark by default.
  assert.equal(parseUrlState('', tool).imprint, null);
  assert.equal(imprintDefaultOn(tool), true);

  // Invariant 2: `imprint=0` / `imprint=off` → explicit OFF, and it survives a
  // serialize → parse round trip (unlike c2pa's own off value, imprint has no
  // lifetime to preserve, so the round trip is exactly '0').
  assert.equal(parseUrlState('imprint=0', tool).imprint, false);
  assert.equal(parseUrlState('imprint=off', tool).imprint, false);
  const qsOff = serializeUrlState([], { imprint: false });
  assert.equal(qsOff, 'imprint=0');
  assert.equal(parseUrlState(qsOff, tool).imprint, false);

  // Invariant 3: existing `imprint=1`/`on`/empty links still read as ON - and
  // because ON is now the default, serializing the on state omits the param
  // rather than re-writing it (a plain link stays clean).
  assert.equal(parseUrlState('imprint=1', tool).imprint, true);
  assert.equal(parseUrlState('imprint=on', tool).imprint, true);
  assert.equal(parseUrlState('imprint=', tool).imprint, true);
  assert.equal(serializeUrlState([], { imprint: true }), '');
  assert.equal(serializeUrlState([], {}), '');

  // A tool that starts without the mark (`render.imprint: false`) is the reverse: asking
  // for the mark is the choice a link has to state, and leaving it out is the default.
  const qsOn = serializeUrlState([], { imprint: true, imprintDefault: false });
  assert.equal(qsOn, 'imprint=1');
  assert.equal(parseUrlState(qsOn, tool).imprint, true);
  assert.equal(serializeUrlState([], { imprint: false, imprintDefault: false }), '');
  assert.equal(serializeUrlState([], { imprintDefault: false }), '', 'nobody said, so the link says nothing');
  assert.equal(serializeUrlState([], { imprint: false, imprintDefault: true }), 'imprint=0');
  assert.equal(serializeUrlState([], { imprint: true, imprintDefault: true }), '');

  // PDF and PPTX can carry the mark in embedded images. ZIP only forwards the choice to its members.
  for (const fmt of ['png', 'jpg', 'jpeg', 'webp', 'avif', 'tiff', 'bmp', 'jxl', 'jxl-lossless', 'pdf', 'pdf-cmyk', 'pptx']) {
    assert.equal(isImprintFormat(fmt), true, `${fmt} can carry the Imprint`);
  }
  for (const fmt of ['svg', 'cmyk-tiff', 'html', 'gif', 'apng', 'mp4', 'webm', 'zip', 'eps', 'dxf', 'json', 'csv']) {
    assert.equal(isImprintFormat(fmt), false, `${fmt} must not be imprint-capable`);
  }

  // imprint is reserved - never mistaken for a tool input.
  assert.equal('imprint' in parseUrlState('imprint=0', tool).values, false);
});

test('url-mode: meta param - default-on generator-metadata strip round-trip', () => {
  const tool = { inputs: [], render: {} };
  // Absent ⇒ null (keep the source field by default).
  assert.equal(parseUrlState('', tool).metadata, null);
  // Explicit opt-out ⇒ false, and round-trips as `meta=off`.
  assert.equal(parseUrlState('meta=off', tool).metadata, false);
  assert.equal(parseUrlState('meta=0', tool).metadata, false);
  const qs = serializeUrlState([], { metadata: false });
  assert.equal(qs, 'meta=off');
  assert.equal(parseUrlState(qs, tool).metadata, false);
  // Default-on omits the param (a plain link stays clean); affirmative reads true.
  assert.equal(serializeUrlState([], { metadata: true }), '');
  assert.equal(parseUrlState('meta=1', tool).metadata, true);
  // Reserved - never a tool input.
  assert.equal('meta' in parseUrlState('meta=off', tool).values, false);
});

test('url-mode: hdr param - opt-in parse/serialize round-trip', () => {
  const tool = { inputs: [], render: {} };
  // Off by default (absent ⇒ null ⇒ SDR).
  assert.equal(parseUrlState('', tool).hdr, null);
  assert.equal(parseUrlState('hdr=0', tool).hdr, null);
  assert.equal(parseUrlState('hdr=off', tool).hdr, null);
  // Affirmative forms enable Rec.2100 PQ (default dials). See the tuning test for the compact form.
  const DEF = { peakNits: 1000, reach: 45, lift: 0, richness: 40 };
  assert.deepEqual(parseUrlState('hdr=1', tool).hdr, DEF);
  assert.deepEqual(parseUrlState('hdr=on', tool).hdr, DEF);
  assert.deepEqual(parseUrlState('hdr=pq', tool).hdr, DEF);
  assert.deepEqual(parseUrlState('hdr=', tool).hdr, DEF);
  // Serialize: opt-in, so only truthy writes the param (default link stays clean).
  assert.equal(serializeUrlState([], { hdr: '1' }), 'hdr=1');
  assert.equal(serializeUrlState([], {}), '');
  assert.deepEqual(parseUrlState(serializeUrlState([], { hdr: '1' }), tool).hdr, DEF);
  // hdr is reserved - never mistaken for a tool input.
  assert.equal('hdr' in parseUrlState('hdr=1', tool).values, false);
});

test('url-mode: hdr tuning dials - parse, clamp, serialize round-trip', () => {
  const tool = { inputs: [], render: {} };
  // `hdr=1` → default dials.
  assert.deepEqual(parseUrlState('hdr=1', tool).hdr, { peakNits: 1000, reach: 45, lift: 0, richness: 40 });
  // Tuned compact form `peak-reach-lift-richness`.
  assert.deepEqual(parseUrlState('hdr=1600-60-10-50', tool).hdr, { peakNits: 1600, reach: 60, lift: 10, richness: 50 });
  // Missing trailing fields fall back to their default dials.
  assert.deepEqual(parseUrlState('hdr=1600', tool).hdr, { peakNits: 1600, reach: 45, lift: 0, richness: 40 });
  // Out-of-range dials clamp to their bounds.
  assert.deepEqual(parseUrlState('hdr=99999-200-0-0', tool).hdr, { peakNits: 10000, reach: 100, lift: 0, richness: 0 });
  // serializeHdr: all-default → clean `1`; any off-default → the compact form.
  assert.equal(serializeHdr({ peakNits: 1000, reach: 45, lift: 0, richness: 40 }), '1');
  assert.equal(serializeHdr({ peakNits: 1600, reach: 60, lift: 0, richness: 40 }), '1600-60-0-40');
  const round = { peakNits: 1200, reach: 30, lift: 20, richness: 65 };
  assert.deepEqual(parseUrlState('hdr=' + serializeHdr(round), tool).hdr, round);
});

test('url-mode: lang param - alias normalization + serialize round-trip', () => {
  const tool = { inputs: [], render: {} };
  // Canonical codes pass through.
  assert.equal(parseUrlState('lang=es', tool).lang, 'es');
  assert.equal(parseUrlState('lang=zh', tool).lang, 'zh');
  // Informal aliases (country codes people actually type) normalize to canonical.
  assert.equal(parseUrlState('lang=cn', tool).lang, 'zh');
  assert.equal(parseUrlState('lang=jp', tool).lang, 'ja');
  assert.equal(parseUrlState('lang=ZH-CN', tool).lang, 'zh');
  // Traditional Chinese is a distinct canonical code from zh (Simplified) - country/script aliases normalize to it.
  assert.equal(parseUrlState('lang=zh-hant', tool).lang, 'zh-hant');
  assert.equal(parseUrlState('lang=tw', tool).lang, 'zh-hant');
  assert.equal(parseUrlState('lang=zh-TW', tool).lang, 'zh-hant');
  assert.equal(parseUrlState('lang=hk', tool).lang, 'zh-hant');
  // Brazilian Portuguese - country code + underscore/hyphen region variants.
  assert.equal(parseUrlState('lang=pt', tool).lang, 'pt');
  assert.equal(parseUrlState('lang=br', tool).lang, 'pt');
  assert.equal(parseUrlState('lang=pt-BR', tool).lang, 'pt');
  assert.equal(parseUrlState('lang=pt_br', tool).lang, 'pt');
  // Malay/Tagalog - country code + Filipino alias.
  assert.equal(parseUrlState('lang=ms', tool).lang, 'ms');
  assert.equal(parseUrlState('lang=my', tool).lang, 'ms');
  assert.equal(parseUrlState('lang=tl', tool).lang, 'tl');
  assert.equal(parseUrlState('lang=fil', tool).lang, 'tl');
  // Czech + Dutch + Swedish - plain canonical codes, no informal aliases needed.
  assert.equal(parseUrlState('lang=cs', tool).lang, 'cs');
  assert.equal(parseUrlState('lang=nl', tool).lang, 'nl');
  assert.equal(parseUrlState('lang=sv', tool).lang, 'sv');
  // Hindi - canonical code + regioned browser tag.
  assert.equal(parseUrlState('lang=hi', tool).lang, 'hi');
  assert.equal(parseUrlState('lang=hi-IN', tool).lang, 'hi');
  // Bengali - canonical code + both regioned tags (Bangladesh + West Bengal).
  assert.equal(parseUrlState('lang=bn', tool).lang, 'bn');
  assert.equal(parseUrlState('lang=bn-BD', tool).lang, 'bn');
  assert.equal(parseUrlState('lang=bn-IN', tool).lang, 'bn');
  // Urdu - canonical code + regioned tags.
  assert.equal(parseUrlState('lang=ur', tool).lang, 'ur');
  assert.equal(parseUrlState('lang=ur-PK', tool).lang, 'ur');
  // Indonesian - canonical code + the deprecated ISO 'in' code Android WebViews still emit.
  assert.equal(parseUrlState('lang=id', tool).lang, 'id');
  assert.equal(parseUrlState('lang=in', tool).lang, 'id');
  assert.equal(parseUrlState('lang=in-ID', tool).lang, 'id');
  // Turkish - canonical code + regioned tags (Türkiye + Cyprus).
  assert.equal(parseUrlState('lang=tr', tool).lang, 'tr');
  assert.equal(parseUrlState('lang=tr-TR', tool).lang, 'tr');
  assert.equal(parseUrlState('lang=tr-CY', tool).lang, 'tr');
  // Ukrainian - canonical code, regioned tag, and the country code people type.
  assert.equal(parseUrlState('lang=uk', tool).lang, 'uk');
  assert.equal(parseUrlState('lang=uk-UA', tool).lang, 'uk');
  assert.equal(parseUrlState('lang=ua', tool).lang, 'uk');
  // Polish - canonical code + regioned tag.
  assert.equal(parseUrlState('lang=pl', tool).lang, 'pl');
  assert.equal(parseUrlState('lang=pl-PL', tool).lang, 'pl');
  // Absent/unrecognized → null, so the caller falls back to its own default chain.
  assert.equal(parseUrlState('', tool).lang, null);
  assert.equal(parseUrlState('lang=klingon', tool).lang, null);
  // lang is reserved - never mistaken for a tool input.
  assert.equal('lang' in parseUrlState('lang=de', tool).values, false);
  // Serialize: English (the default) is omitted; other languages round-trip.
  assert.equal(serializeUrlState([], { lang: 'en' }), '');
  assert.equal(serializeUrlState([], {}), '');
  assert.equal(serializeUrlState([], { lang: 'de' }), 'lang=de');
});

test('lang: sortedLangs - the shared picker orderings (speakers default, az)', () => {
  const pop = sortedLangs();
  // No-arg IS the most-spoken-first order - the pickers' default.
  assert.deepEqual(pop, sortedLangs('speakers'));
  // Same membership as LANGS, every code exactly once, in both orders.
  assert.deepEqual([...pop].sort(), [...LANGS].sort());
  assert.deepEqual([...sortedLangs('az')].sort(), [...LANGS].sort());
  // Speakers: descending; equal-speakers ties keep LANGS order.
  assert.equal(pop[0], 'en');
  for (let i = 1; i < pop.length; i++) {
    const prev = pop[i - 1]!, cur = pop[i]!;
    assert.ok(
      LANG_META[prev].speakers > LANG_META[cur].speakers
      || (LANG_META[prev].speakers === LANG_META[cur].speakers && LANGS.indexOf(prev) < LANGS.indexOf(cur)),
      `speakers order: ${prev} must outrank ${cur}`,
    );
  }
  // A–Z: ascending by the nativeName the picker actually shows (English collation).
  const az = sortedLangs('az');
  for (let i = 1; i < az.length; i++) {
    assert.ok(
      LANG_META[az[i - 1]!].nativeName.localeCompare(LANG_META[az[i]!].nativeName, 'en') <= 0,
      `az order: ${az[i - 1]} must not follow ${az[i]}`,
    );
  }
  assert.notEqual(az[0], 'en'); // proves az isn't the speakers order re-labelled
  // Pure: fresh array per call, LANGS itself never reordered.
  assert.notEqual(sortedLangs(), pop);
  assert.equal(LANGS[0], 'en');
});

test('url-mode: compact blocks fold a raw comma into the last field (no shift)', () => {
  // The compact encoder percent-encodes ',' inside values, so a raw comma only
  // appears in a hand-edited URL. It must corrupt at most the LAST field rather
  // than shifting every field after it (and the tail is absorbed, never dropped).
  const manifest: any = { inputs: [{ id: 'rows', type: 'blocks', fields: [
    { id: 'a', type: 'text' }, { id: 'b', type: 'text' },
  ] }] };
  const { values }: any = parseUrlState('rows=x,y,z', manifest);
  assert.equal(values.rows.length, 1);
  assert.equal(values.rows[0].a, 'x');
  assert.equal(values.rows[0].b, 'y,z'); // overflow folded into the last field
});

test('url-mode: the compact block form cannot carry a ~ separator (why the encoder bails to JSON)', () => {
  // URLSearchParams percent-decodes the whole param value BEFORE decodeBlocksCompact
  // splits it, so a '~' can never be escaped into a compact value: even '%7E'
  // decodes to '~' first and then splits. This documents the hazard - the shell's
  // encodeBlocksCompact detects a separator-bearing value and falls back to the
  // lossless JSON form (asserted below) rather than emitting a corrupt compact link.
  const manifest: any = { inputs: [{ id: 'rows', type: 'blocks', fields: [
    { id: 'a', type: 'text' }, { id: 'b', type: 'text' },
  ] }] };
  // Escaping does NOT help: %7E is decoded to '~' by URLSearchParams, then split.
  assert.equal((parseUrlState('rows=Q1%7EQ2,5', manifest).values as any).rows.length, 2);
});

test('url-mode: a block value containing a ~ round-trips losslessly via the JSON form', () => {
  // The JSON block form (what encodeBlocksCompact bails to) is fully percent-encoded
  // as one param value, so URLSearchParams reverses it exactly and JSON.parse restores
  // the literal '~'. This is the safe path a tilde-bearing imported row takes.
  const manifest: any = { inputs: [{ id: 'rows', type: 'blocks', fields: [
    { id: 'a', type: 'text' }, { id: 'b', type: 'text' },
  ] }] };
  const query = new URLSearchParams({ rows: JSON.stringify([{ a: 'Q1~Q2', b: '5' }]) }).toString();
  const { values }: any = parseUrlState(query, manifest);
  assert.equal(values.rows.length, 1, 'stays a single block');
  assert.equal(values.rows[0].a, 'Q1~Q2');
  assert.equal(values.rows[0].b, '5');
});

test('url-mode: explicit clears survive serialization and default hydration', () => {
  const manifest = { inputs: [
    { id: 'title', type: 'text' as const, default: 'Demo' },
    { id: 'photo', type: 'asset' as const, default: { source: 'library' as const, id: 'demo' } },
    { id: 'rows', type: 'blocks' as const, fields: [{ id: 'label', type: 'text' as const }], default: [{ label: 'Demo' }] },
    { id: 'grid', type: 'table' as const, default: { columns: ['Demo'], rows: [['1']] } },
  ] };
  const values = { title: '', photo: null, rows: [], grid: { columns: [], rows: [] } };
  const model = buildInputModel(manifest, { initial: values });
  const restored = buildInputModel(manifest, { initial: parseUrlState(serializeUrlState(model), manifest).values });
  assert.deepEqual(modelToValues(restored), values);
});

test('url-mode: round-trips', () => {
  const model = [
    { id: 'heading', type: 'text', value: 'Hi there' },
    { id: 'count', type: 'number', value: 5 },
    { id: 'enabled', type: 'boolean', value: true },
    { id: 'logo', type: 'asset', value: { source: 'library', id: 'suse/logo/primary' } },
  ];
  const serialized = serializeUrlState(model);
  const { values }: any = parseUrlState(serialized, SAMPLE_MANIFEST);
  assert.equal(values.heading, 'Hi there');
  assert.equal(values.count, 5);
  assert.equal(values.enabled, true);
  assert.equal(values.logo.id, 'suse/logo/primary');
});

// ─── inputs ─────────────────────────────────────────────────────────────────

test('inputs: defaults applied when no initial value', () => {
  const manifest: any = {
    inputs: [
      { id: 'name', type: 'text', default: 'Anon' },
      { id: 'count', type: 'number', default: 10 },
    ],
  };
  const model: any = buildInputModel(manifest);
  assert.equal(model[0].value, 'Anon');
  assert.equal(model[1].value, 10);
});

test('inputs: bindToProfile pulls from profile', () => {
  const manifest: any = {
    inputs: [{ id: 'name', type: 'text', bindToProfile: 'firstname' }],
  };
  const model: any = buildInputModel(manifest, { profile: { firstname: 'Geeko' } });
  assert.equal(model[0].value, 'Geeko');
});

test('inputs: initial values override defaults and profile', () => {
  const manifest: any = {
    inputs: [{ id: 'name', type: 'text', default: 'Anon', bindToProfile: 'firstname' }],
  };
  const model: any = buildInputModel(manifest, {
    profile: { firstname: 'Geeko' },
    initial: { name: 'OverrideValue' },
  });
  assert.equal(model[0].value, 'OverrideValue');
  assert.equal(model[0].isDirty, true);
});

test('inputs: number constraints clamp to min/max on update', () => {
  const manifest: any = { inputs: [{ id: 'opacity', type: 'number', min: 0, max: 100 }] };
  let model: any = buildInputModel(manifest);
  model = updateInput(model, 'opacity', 150);
  assert.equal(model[0].value, 100);
  model = updateInput(model, 'opacity', -50);
  assert.equal(model[0].value, 0);
});

test('inputs: text maxLength truncates on update', () => {
  const manifest: any = { inputs: [{ id: 'name', type: 'text', maxLength: 5 }] };
  let model: any = buildInputModel(manifest);
  model = updateInput(model, 'name', 'TooLongValue');
  assert.equal(model[0].value, 'TooLo');
});

test('inputs: select options carry badge + formats through to the model', () => {
  // The badged picker + effect-reactive format bar read these off the model; the
  // model is `{...input}`, so they must survive verbatim (a regression here would
  // silently drop the pill and the per-effect format narrowing).
  const model: any = buildInputModel({
    render: { formats: ['png', 'svg', 'pdf'] },
    inputs: [{
      id: 'effect', type: 'select', default: 'halftone',
      options: [
        { value: 'halftone', label: 'Halftone', badge: 'vector', formats: ['svg', 'pdf', 'png'] },
        { value: 'duotone', label: 'Duotone', badge: 'raster', formats: ['png'] },
      ],
    }],
  });
  const eff = model.find((i: any) => i.id === 'effect');
  assert.equal(eff.control, 'select');
  assert.equal(eff.options[0].badge, 'vector');
  assert.deepEqual(eff.options[0].formats, ['svg', 'pdf', 'png']);
  assert.equal(eff.options[1].badge, 'raster');
  assert.deepEqual(eff.options[1].formats, ['png']);
});

test('inputs: convertPaths toggle is auto-injected for vector-format tools', () => {
  const model: any = buildInputModel({ render: { formats: ['png', 'svg'] }, inputs: [{ id: 'name', type: 'text' }] });
  const cp = model.find((i: any) => i.id === 'convertPaths');
  assert.ok(cp, 'convertPaths injected when svg is a format');
  assert.equal(cp.value, false);
  assert.equal(cp.group, 'export');
  assert.equal(cp.control, 'checkbox');
  // pdf and pdf-cmyk also count as vector formats.
  assert.ok(buildInputModel({ render: { formats: ['pdf'] }, inputs: [] }).some(i => i.id === 'convertPaths'));
  assert.ok(buildInputModel({ render: { formats: ['pdf-cmyk'] }, inputs: [] }).some(i => i.id === 'convertPaths'));
});

test('inputs: convertPaths absent for raster-only tools; opt-out + no-clobber honoured', () => {
  // Raster-only tool → no toggle.
  assert.ok(!buildInputModel({ render: { formats: ['png', 'jpg'] }, inputs: [] }).some(i => i.id === 'convertPaths'));
  // render.convertPaths:false suppresses the toggle entirely even for a vector
  // format (e.g. capture tools, where text-outlining doesn't apply).
  assert.ok(!buildInputModel({ render: { formats: ['svg'], convertPaths: false }, inputs: [] }).some(i => i.id === 'convertPaths'));
  // A tool declaring its own convertPaths input is not double-injected.
  const declared: any = buildInputModel({ render: { formats: ['svg'] }, inputs: [{ id: 'convertPaths', type: 'boolean', default: false, label: 'Mine' }] })
    .filter(i => i.id === 'convertPaths');
  assert.equal(declared.length, 1);
  assert.equal(declared[0].label, 'Mine');
});

test('inputs: pickControl chooses widget by type and hints', () => {
  const manifest: any = {
    inputs: [
      { id: 'a', type: 'text' },
      { id: 'b', type: 'longtext' },
      { id: 'c', type: 'number', display: 'slider' },
      { id: 'd', type: 'color', palette: 'suse/palette/brand-core' },
      { id: 'e', type: 'color' },
      { id: 'f', type: 'asset' },
    ],
  };
  const model: any = buildInputModel(manifest);
  assert.equal(model[0].control, 'text-input');
  assert.equal(model[1].control, 'textarea');
  assert.equal(model[2].control, 'slider');
  assert.equal(model[3].control, 'palette-picker');
  assert.equal(model[4].control, 'color-picker');
  assert.equal(model[5].control, 'asset-picker');
});

test('inputs: modelToValues produces a flat object for template hydration', () => {
  const model: any = [
    { id: 'a', value: 'one' },
    { id: 'b', value: 2 },
  ];
  assert.deepEqual(modelToValues(model), { a: 'one', b: 2 });
});

// ─── template ──────────────────────────────────────────────────────────────

test('template: hydrates simple variables', () => {
  const out = hydrate('<p>{{name}}</p>', { name: 'Geeko' });
  assert.equal(out, '<p>Geeko</p>');
});

test('template: escapes HTML by default (XSS guard)', () => {
  const out = hydrate('<p>{{name}}</p>', { name: '<script>alert(1)</script>' });
  assert.equal(out.includes('<script>'), false);
  assert.equal(out.includes('&lt;script&gt;'), true);
});

test('template: triple-stache allows trusted raw HTML', () => {
  const out = hydrate('<div>{{{html}}}</div>', { html: '<em>ok</em>' });
  assert.equal(out, '<div><em>ok</em></div>');
});

test('template: asset helper returns the url', () => {
  const out = hydrate('<img src="{{asset logo}}">', {
    logo: { url: 'blob:abc', width: 200 },
  });
  assert.equal(out, '<img src="blob:abc">');
});

test('template: media helper emits <img> for a still raster/vector', () => {
  assert.equal(
    hydrate('{{media logo}}', { logo: { type: 'raster', url: 'blob:abc', meta: { name: 'Logo' } } }),
    '<img src="blob:abc" alt="Logo">',
  );
});

test('template: media helper emits an autoplaying <video> for a video asset', () => {
  const out = hydrate('{{media clip}}', { clip: { id: 'user/clip', type: 'video', url: 'blob:vid' } });
  assert.equal(out, '<video src="blob:vid" data-video-key="user/clip" autoplay loop muted playsinline></video>');
});

test('template: media helper honours playback options and a poster', () => {
  const out = hydrate('{{media clip controls=true loop=false autoplay=false}}', {
    clip: { id: 'user/clip', type: 'video', url: 'blob:vid', meta: { posterUrl: 'blob:poster' } },
  });
  assert.equal(out, '<video src="blob:vid" data-video-key="user/clip" poster="blob:poster" muted controls playsinline></video>');
});

test('template: media helper emits a lottie marker div', () => {
  const out = hydrate('{{media anim}}', { anim: { type: 'lottie', url: 'blob:json' } });
  assert.equal(out, '<div data-lottie-src="blob:json" data-lottie-loop="1" data-lottie-autoplay="1" data-lottie-fit="contain"></div>');
});

test('template: media helper escapes every interpolated attribute (no XSS)', () => {
  const out = hydrate('{{media clip}}', {
    clip: { type: 'video', url: 'blob:v"><script>alert(1)</script>' },
  });
  assert.ok(!out.includes('<script>'), 'raw script must not survive');
  assert.ok(out.includes('&quot;&gt;&lt;script&gt;'), 'quotes/brackets are escaped');
});

test('template: media helper is empty for a ref with no url', () => {
  assert.equal(hydrate('{{media logo}}', { logo: { type: 'raster' } }), '');
  assert.equal(hydrate('{{media logo}}', {}), '');
});

test('template: markdown does bold, italic, strikethrough and paragraphs', () => {
  assert.equal(hydrate('{{{markdown t}}}', { t: '**b** and *i*' }),
    '<p><strong>b</strong> and <em>i</em></p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '~~gone~~' }), '<p><del>gone</del></p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '~~**both**~~' }),
    '<p><del><strong>both</strong></del></p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: 'a\n\nb' }), '<p>a</p><p>b</p>');
});

test('template: markdown renders a GFM table as a classed table, cells escaped and aligned', () => {
  assert.equal(hydrate('{{{markdown t}}}', { t: '| A | B |\n| --- | --- |\n| 1 | 2 |' }),
    '<table class="md-table"><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>');
  // Alignment from the delimiter row, formatting and an escaped pipe inside a cell, a
  // short row padded, and the lines around the table kept as their own paragraphs.
  assert.equal(hydrate('{{{markdown t}}}', { t: 'Intro\n| A | B |\n|:--|--:|\n| **x** \\| y | <b> |\n| only |\nafter' }),
    '<p>Intro</p><table class="md-table"><thead><tr><th class="md-align-left">A</th><th class="md-align-right">B</th></tr></thead>'
    + '<tbody><tr><td class="md-align-left"><strong>x</strong> | y</td><td class="md-align-right">&lt;b&gt;</td></tr>'
    + '<tr><td class="md-align-left">only</td><td class="md-align-right"></td></tr></tbody></table><p>after</p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '| A |\n|:-:|' }),
    '<table class="md-table"><thead><tr><th class="md-align-center">A</th></tr></thead></table>');
});

test('template: markdown with no table is as it was: pipes and rules stay text', () => {
  assert.equal(hydrate('{{{markdown t}}}', { t: 'a | b\n---\nc' }), '<p>a | b<br>---<br>c</p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: 'Heading\n---' }), '<p>Heading<br>---</p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '| A | B |\n| --- |' }), '<p>| A | B |<br>| --- |</p>', 'the cell counts differ, so no table');
  assert.equal(hydrate('{{{markdown t}}}', { t: 'yes | no' }), '<p>yes | no</p>');
});

test('template: markdown renders bullet lists; lone * stays literal', () => {
  assert.equal(hydrate('{{{markdown t}}}', { t: '- one\n- **two**' }),
    '<ul><li>one</li><li><strong>two</strong></li></ul>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '* a\n* b' }),
    '<ul><li>a</li><li>b</li></ul>');
  // A non-list paragraph with a stray asterisk is not turned into a list/italic.
  assert.equal(hydrate('{{{markdown t}}}', { t: 'cost is 5 * 3' }), '<p>cost is 5 * 3</p>');
});

test('template: markdown renders numbered lists (numbers baked, normalised to 1..n)', () => {
  assert.equal(hydrate('{{{markdown t}}}', { t: '1. one\n2. **two**' }),
    '<ol style="list-style:none"><li><span class="md-index">1.</span> one</li>' +
    '<li><span class="md-index">2.</span> <strong>two</strong></li></ol>');
  // "N)" markers work too, and the list always renumbers from 1.
  assert.equal(hydrate('{{{markdown t}}}', { t: '3) a\n4) b' }),
    '<ol style="list-style:none"><li><span class="md-index">1.</span> a</li>' +
    '<li><span class="md-index">2.</span> b</li></ol>');
  // A decimal mid-number (no space after the dot) is not a list marker.
  assert.equal(hydrate('{{{markdown t}}}', { t: '3.5 million' }), '<p>3.5 million</p>');
});

test('template: markdown renders # headings and splits body beneath them', () => {
  assert.equal(hydrate('{{{markdown t}}}', { t: '# Big' }), '<h1>Big</h1>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '### *small*' }), '<h3><em>small</em></h3>');
  // Six levels max; a seventh hash falls back to a paragraph.
  assert.equal(hydrate('{{{markdown t}}}', { t: '###### deep' }), '<h6>deep</h6>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '####### too deep' }), '<p>####### too deep</p>');
  // A heading directly above body text (no blank line) still becomes its own block.
  assert.equal(hydrate('{{{markdown t}}}', { t: '## Title\nBody text' }),
    '<h2>Title</h2><p>Body text</p>');
  // A heading followed by a bullet list, one block, no blank line.
  assert.equal(hydrate('{{{markdown t}}}', { t: '# Head\n- a\n- b' }),
    '<h1>Head</h1><ul><li>a</li><li>b</li></ul>');
});

test('template: markdown renders links and images, allowlisting the URL scheme', () => {
  assert.equal(hydrate('{{{markdown t}}}', { t: '[SUSE](https://suse.com)' }),
    '<p><a href="https://suse.com">SUSE</a></p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '![a cat](https://x.test/c.png)' }),
    '<p><img class="md-image" src="https://x.test/c.png" alt="a cat"></p>');
  // Image syntax wins over link syntax (the "!" is not left dangling).
  assert.equal(hydrate('{{{markdown t}}}', { t: '![](/logo.svg)' }),
    '<p><img class="md-image" src="/logo.svg" alt=""></p>');
  // data:/blob: are image-only; a link to one degrades to its plain label.
  assert.equal(hydrate('{{{markdown t}}}', { t: '![px](data:image/png;base64,AAA)' }),
    '<p><img class="md-image" src="data:image/png;base64,AAA" alt="px"></p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '[px](data:text/html,hi)' }), '<p>px</p>');
  // Emphasis composes inside a link label; the URL is parked across that pass, so
  // an asterisk or "~~" in a query string can't be rewritten mid-attribute.
  assert.equal(hydrate('{{{markdown t}}}', { t: '[**go** now](/a?q=*x*&b=~~y~~)' }),
    '<p><a href="/a?q=*x*&amp;b=~~y~~"><strong>go</strong> now</a></p>');
  // Links and images work inside list items and headings.
  assert.equal(hydrate('{{{markdown t}}}', { t: '- [one](/1)\n- [two](/2)' }),
    '<ul><li><a href="/1">one</a></li><li><a href="/2">two</a></li></ul>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '## [Docs](/docs)' }),
    '<h2><a href="/docs">Docs</a></h2>');
});

test('template: markdown drops unsafe link/image URLs and can never emit a live tag', () => {
  // javascript: and friends render as plain text - no href, no element.
  assert.equal(hydrate('{{{markdown t}}}', { t: '[click](javascript:evil)' }), '<p>click</p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '[x](vbscript:foo)' }), '<p>x</p>');
  // Control characters can't smuggle a scheme past the probe.
  assert.equal(hydrate('{{{markdown t}}}', { t: '[x](java\tscript:evil)' }), '<p>[x](java\tscript:evil)</p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '![x](javascript:evil)' }), '<p>x</p>');
  // An unsafe image with no alt keeps the literal markup rather than vanishing.
  assert.equal(hydrate('{{{markdown t}}}', { t: '![](javascript:evil)' }),
    '<p>![](javascript:evil)</p>');
  // Label, alt and URL are all escaped first, so no author text becomes markup.
  assert.equal(hydrate('{{{markdown t}}}', { t: '[<b>hi</b>](/a)' }),
    '<p><a href="/a">&lt;b&gt;hi&lt;/b&gt;</a></p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '![" onerror="x](/a.png)' }),
    '<p><img class="md-image" src="/a.png" alt="&quot; onerror=&quot;x"></p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '[a](/x"onmouseover="y)' }),
    '<p><a href="/x&quot;onmouseover=&quot;y">a</a></p>');
});

test('template: a link inside a picture\'s alt text never opens the attribute it is written in', () => {
  const html = (t: string) => hydrate('{{{markdown t}}}', { t });
  assert.equal(html('![ [x](data:,) y](onerror=a//)'),
    '<p><img class="md-image" src="data:," alt=" [x"> y](onerror=a//)</p>');
  assert.equal(html('[![alt](/i.png)](/go)'), '<p><a href="/go"><img class="md-image" src="/i.png" alt="alt"></a></p>');
  const parts = ['[x](/a)', '![p](/b.png)', '[x](data:,)', '**b**', '~~d~~', '*i*', '"', "'", '`', '=', ' ', '(', ')', '[', ']', '!', 'onerror=a', 'onload=a//', 'data:,', '/c', '|', '\u0000', '0'];
  // A fixed sequence, so every machine tries the same texts.
  let seed = 7;
  const next = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  for (let i = 0; i < 20_000; i++) {
    const text = Array.from({ length: 2 + next(9) }, () => parts[next(parts.length)]).join('');
    const out = html(text);
    assert.ok(!out.includes('\u0000'), JSON.stringify(text));
    // Every tag is one of the fixed shapes, and what is left holds no angle bracket.
    const rest = out.replace(/<img class="md-image" src="[^"<>]*" alt="[^"<>]*">|<a href="[^"<>]*">|<\/a>|<ol style="list-style:none">|<\/?(?:p|strong|del|em|ul|ol|li|span|br|h[1-6]|table|thead|tbody|tr|th|td)(?: class="[a-z -]+")?>/g, '');
    assert.doesNotMatch(rest, /[<>]/, `${JSON.stringify(text)} gave ${out}`);
  }
});

test('template: data-format helpers (icsStamp, rfcText, csvCell) with raw hydration', () => {
  const raw = (src: string, values: any) => hydrate(src, values, { raw: true });
  // icsStamp: datetime-local / date → iCalendar basic form
  assert.equal(raw('{{icsStamp t}}', { t: '2026-09-15T14:30' }), '20260915T143000');
  assert.equal(raw('{{icsStamp t}}', { t: '2026-09-15' }), '20260915');
  assert.equal(raw('{{icsStamp t}}', { t: '' }), '');
  // rfcText: escape iCalendar/vCard text (backslash, ';', ',', newline)
  assert.equal(raw('{{rfcText t}}', { t: 'Designer, Brand; SUSE' }), 'Designer\\, Brand\\; SUSE');
  // csvCell: RFC 4180 - quote only when needed, doubling embedded quotes
  assert.equal(raw('{{csvCell t}}', { t: 'plain' }), 'plain');
  assert.equal(raw('{{csvCell t}}', { t: 'a,b' }), '"a,b"');
  assert.equal(raw('{{csvCell t}}', { t: 'say "hi"' }), '"say ""hi"""');
  // raw mode must NOT HTML-escape - a vCard EMAIL with & stays verbatim
  assert.equal(raw('EMAIL:{{t}}', { t: 'a&b@x.com' }), 'EMAIL:a&b@x.com');
  // default (HTML) mode still escapes, unchanged
  assert.equal(hydrate('{{t}}', { t: 'a&b' }), 'a&amp;b');
});

test('template: markdown direction markers become arrow bullets; lone marker stays literal', () => {
  // "> " at line start → list item tagged for an arrow marker.
  assert.equal(hydrate('{{{markdown t}}}', { t: '> one\n> **two**' }),
    '<ul><li class="md-arrow">one</li><li class="md-arrow"><strong>two</strong></li></ul>');
  // The other three directions each get their own per-direction class.
  assert.equal(hydrate('{{{markdown t}}}', { t: '< left\n^ up\nv down' }),
    '<ul><li class="md-arrow-left">left</li><li class="md-arrow-up">up</li><li class="md-arrow-down">down</li></ul>');
  // Mixed markers in one block: each item keeps its own marker style.
  assert.equal(hydrate('{{{markdown t}}}', { t: '- a\n> b\n< c' }),
    '<ul><li>a</li><li class="md-arrow">b</li><li class="md-arrow-left">c</li></ul>');
  // A marker mid-line, or without a trailing space, is not a bullet - it stays
  // literal text (HTML-escaped), exactly like a stray "*".
  assert.equal(hydrate('{{{markdown t}}}', { t: 'a > b' }), '<p>a &gt; b</p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: '>nospace' }), '<p>&gt;nospace</p>');
  assert.equal(hydrate('{{{markdown t}}}', { t: 'a < b' }), '<p>a &lt; b</p>');
});

test('template: arrow helper swaps a leading direction marker for its glyph', () => {
  // Single-line counterpart to the markdown arrow bullet: leading "> " → "→ ".
  assert.equal(hydrate('{{arrow t}}', { t: '> Get started' }), '→ Get started');
  // The other three directions map to their own glyphs.
  assert.equal(hydrate('{{arrow t}}', { t: '< Back' }), '← Back');
  assert.equal(hydrate('{{arrow t}}', { t: '^ Up' }), '↑ Up');
  assert.equal(hydrate('{{arrow t}}', { t: 'v Down' }), '↓ Down');
  // Leading whitespace before the marker is tolerated, like the bullet regex.
  assert.equal(hydrate('{{arrow t}}', { t: '  > Go' }), '→ Go');
  // A marker mid-text, or without a trailing space, is left literal (HTML-escaped).
  assert.equal(hydrate('{{arrow t}}', { t: 'a > b' }), 'a &gt; b');
  assert.equal(hydrate('{{arrow t}}', { t: '>nospace' }), '&gt;nospace');
  assert.equal(hydrate('{{arrow t}}', { t: 'a < b' }), 'a &lt; b');
  // No marker → unchanged; the rest of the label is still escaped like {{x}}.
  assert.equal(hydrate('{{arrow t}}', { t: 'Buy & go' }), 'Buy &amp; go');
  // A bare "v" word is left alone - only "v" + space at the very start rewrites.
  assert.equal(hydrate('{{arrow t}}', { t: 'very nice' }), 'very nice');
});

test('annotateTemplate: annotates text refs + attribute refs, <style>/<script> bodies untouched', () => {
  // A stray "<"/">" inside a <style> (CSS comment) or <script> (JS operator) must
  // not desync the tag scanner and suppress annotation of the markup after it.
  const src = [
    '<style>/* markers: ">" and "<" */ .x { a: b; }</style>',
    '<h1>{{heading}}</h1>',
    '<img src="{{asset photo}}" alt="a > b">',
    '<script>for (var i = 0; i < 3; i++) { if (i > 1) {} }</script>',
    '<p>{{body}}</p>',
  ].join('\n');
  const out = annotateTemplate(src, ['heading', 'photo', 'body']);
  // Text refs both before AND after the raw-text elements are annotated.
  assert.ok(out.includes('<!-- ci:heading -->{{heading}}<!-- /ci:heading -->'));
  assert.ok(out.includes('<!-- ci:body -->{{body}}<!-- /ci:body -->'));
  // A ref inside an attribute value gets a literal data-canvas-input baked onto
  // that tag instead of a comment marker (there's no text run to bracket) - the
  // ONLY way most colour/asset inputs actually reach the page is an attribute
  // (style="...", src="..."), so this is the common case, not an edge case.
  // Appended after the tag's existing attributes, just before its closing ">".
  assert.ok(out.includes('<img src="{{asset photo}}" alt="a > b" data-canvas-input="photo">'));
  assert.ok(!out.includes('ci:photo')); // no comment-marker form for this one
  // Raw <style>/<script> element bodies survive completely verbatim.
  assert.ok(out.includes('i < 3') && out.includes('">" and "<"'));
});

test('annotateTemplate: attribute refs - self-closing tags, first-id-wins, author mapping respected', () => {
  const src = [
    '<div style="background:{{color}}"></div>',
    '<input value="{{name}}" />',
    '<span style="color:{{a}}; border-color:{{b}}"></span>',
    '<div data-canvas-input="rows:0" style="background:{{color}}"></div>',
    '</div>',
  ].join('\n');
  const out = annotateTemplate(src, ['color', 'name', 'a', 'b']);
  // A paint attribute also gets a data-lolly-paint marker (plans/222): the token an
  // input inherits is resolved onto it later so it survives into a .penpot export.
  assert.ok(out.includes('<div style="background:{{color}}" data-canvas-input="color" data-lolly-paint="fill:color"></div>'));
  // Self-closing: the attribute lands before the "/>", not after it. `value` is not
  // a paint property, so no data-lolly-paint.
  assert.ok(out.includes('<input value="{{name}}" data-canvas-input="name" />'));
  // data-canvas-input tracks the FIRST id; data-lolly-paint carries BOTH paints, each
  // keyed by its Penpot property (CSS `color` is a text colour, `border-color` a stroke).
  assert.ok(out.includes('<span style="color:{{a}}; border-color:{{b}}" data-canvas-input="a" data-lolly-paint="textFill:a;strokeColor:b"></span>'));
  // A tag that already hand-authors its own data-canvas-input keeps it, and still
  // gets the paint marker.
  assert.ok(out.includes('<div data-canvas-input="rows:0" style="background:{{color}}" data-lolly-paint="fill:color"></div>'));
  // A closing tag never gets one, however it's spelled.
  assert.ok(!out.includes('</div data-canvas-input'));
});

test('tokenBindingsOf: maps token-linked colour inputs to their dotted token path, ignoring literals', () => {
  const model = [
    { id: 'bg', type: 'color', value: { ref: '{color.semantic.primary}', value: '#30ba78' } },
    { id: 'edge', type: 'color', value: { ref: 'color.semantic.edge', value: '#cccccc' } },
    { id: 'title', type: 'text', value: 'Hello' },
    { id: 'red', type: 'color', value: '#ff0000' },
  ] as unknown as Parameters<typeof tokenBindingsOf>[0];
  assert.deepEqual(tokenBindingsOf(model), { bg: 'color.semantic.primary', edge: 'color.semantic.edge' });
});

test('resolvePaintBindings: a data-lolly-paint marker becomes a token binding for a linked input, dropped for a literal', () => {
  const html = '<div style="background:#30ba78;color:#111" data-lolly-paint="fill:bg;textFill:fg"></div>'
    + '<rect fill="#ccc" data-lolly-paint="fill:plain"></rect>';
  // `bg` is token-linked, `fg` and `plain` are literals (no entry).
  const out = resolvePaintBindings(html, { bg: 'color.semantic.primary' });
  assert.ok(out.includes('data-lolly-bind="fill:color.semantic.primary"'), 'the linked input resolves to its token');
  assert.ok(!out.includes('data-lolly-paint'), 'every marker is consumed');
  assert.ok(!out.includes('textFill:fg'), 'a literal input binds nothing');
  // The rect whose only marker was a literal loses the attribute entirely.
  assert.ok(out.includes('<rect fill="#ccc"></rect>'));
  // No markers at all is a cheap no-op.
  assert.equal(resolvePaintBindings('<div fill="#000"></div>', { bg: 'x' }), '<div fill="#000"></div>');
});

test('template: asset helper field access', () => {
  const out = hydrate('<img width="{{asset logo "width"}}">', {
    logo: { url: 'blob:abc', width: 200 },
  });
  assert.equal(out, '<img width="200">');
});

test('template: missing values render empty in if-blocks', () => {
  const out = hydrate(
    '{{#if text}}<h1>{{text}}</h1>{{else}}<p>empty</p>{{/if}}',
    {},
  );
  assert.equal(out, '<p>empty</p>');
});

// ─── typed blocks (color-block style) ────────────────────────────────────────
// Blocks whose sub-fields carry a type (select/asset/number/color), a typed
// add-menu discriminator, and per-type visibility. These power color-block.

const TYPED_BLOCKS_MANIFEST: any = {
  inputs: [
    {
      id: 'blocks',
      type: 'blocks',
      addMenu: { field: 'kind', label: 'Add block' },
      fields: [
        { id: 'kind', type: 'select', options: [{ value: 'heading' }, { value: 'blank', repeatable: true }] },
        { id: 'text', type: 'text', showFor: ['heading'] },
        { id: 'bgColor', type: 'color' },
        { id: 'img', type: 'asset', assetType: 'raster', allowUpload: true },
        { id: 'scale', type: 'number', display: 'slider', min: 0.3, max: 2.5, default: 1 },
      ],
    },
  ],
};

test('validate: accepts typed blocks (addMenu, select/asset/number/showFor)', () => {
  const manifest: any = {
    id: 'typed-blocks', name: 'TB', version: '1.0.0', engineVersion: '^1.0.0',
    status: 'official', render: { width: 800, height: 600, formats: ['png'] },
    ...TYPED_BLOCKS_MANIFEST,
  };
  const { valid, errors } = validateManifest(manifest);
  assert.equal(valid, true, JSON.stringify(errors));
});

test('url-mode: decodes typed block sub-fields (asset→ref, color→#, number)', () => {
  // One row: kind,text,bgColor,img,scale - the asset id's "/" arrives as %2F.
  const { values }: any = parseUrlState('blocks=heading,Hi,30ba78,suse%2Flogo%2Fprimary,1.5', TYPED_BLOCKS_MANIFEST);
  const row = values.blocks[0];
  assert.equal(row.kind, 'heading');
  assert.equal(row.text, 'Hi');
  assert.equal(row.bgColor, '#30ba78');                 // # restored for color fields
  assert.deepEqual(row.img, { source: 'library', id: 'suse/logo/primary', _unresolved: true });
  assert.equal(row.scale, '1.5');
});

test('url-mode: empty asset sub-field decodes to null (no phantom ref)', () => {
  const { values }: any = parseUrlState('blocks=blank,,0c322c,,1', TYPED_BLOCKS_MANIFEST);
  assert.equal(values.blocks[0].img, null);
});

test('template: each + lookup + eq render typed blocks with parent class', () => {
  const tpl =
    '{{#each blocks}}<i class="{{kind}}-block" style="color:{{lookup ../fg @index}}">' +
    '{{#if (eq kind "heading")}}{{this.text}}{{/if}}</i>{{/each}}';
  const out = hydrate(tpl, {
    blocks: [{ kind: 'heading', text: 'Hi' }, { kind: 'blank' }],
    fg: ['#ffffff', '#0c322c'],
  });
  assert.match(out, /class="heading-block" style="color:#ffffff"/);
  assert.match(out, /heading-block[^>]*>Hi</);
  assert.match(out, /class="blank-block" style="color:#0c322c"></);  // blank → no text
});

test('runtime: resolves asset sub-fields inside blocks (CLI/URL parity)', async () => {
  const tool: any = {
    manifest: {
      id: 'cb', name: 'CB', version: '1.0.0', engineVersion: '^1.0.0', status: 'official',
      render: { width: 100, height: 100, formats: ['png'] },
      inputs: [{
        id: 'blocks', type: 'blocks', fields: [
          { id: 'kind', type: 'select', options: [{ value: 'a' }] },
          { id: 'img', type: 'asset', assetType: 'raster' },
        ],
      }],
    },
    template: '{{#each blocks}}[{{asset this.img}}]{{/each}}',
  };
  const fetched: any[] = [];
  const host: any = {
    version: '1',
    profile: { get: async () => ({}) },
    assets: { get: async (id: any) => { fetched.push(id); return { id, url: 'blob:' + id }; } },
    log: () => {},
  };
  const rt = await createRuntime(tool, host, {
    blocks: [
      { kind: 'a', img: { source: 'library', id: 'suse/logo/primary', _unresolved: true } },
      { kind: 'a', img: null },
    ],
  });
  const val: any = rt.getModel().find((i: any) => i.id === 'blocks')!.value;
  assert.equal(val[0].img.url, 'blob:suse/logo/primary');   // resolved
  assert.equal(val[1].img, null);                            // left alone
  assert.deepEqual(fetched, ['suse/logo/primary']);          // only the real ref fetched
  assert.match(rt.getHydrated(), /\[blob:suse\/logo\/primary\]\[\]/);  // template sees the url
});

test('runtime: a hook patch key with an undefined value never blanks the input', async () => {
  // The bug as shipped: `return { boxes: migrated || undefined }` -
  // key present, value undefined - used to overwrite the input with undefined
  // via key-presence merging. mergePatch now skips undefined values entirely,
  // for inputs and extras alike.
  const { loadTool, createRuntime } = await import('../engine/src/index.ts');
  const tool = await loadTool('tt', async (p) => {
    if (p.endsWith('tool.json')) return JSON.stringify({
      id: 'tt', name: 'T', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
      render: { formats: ['svg'], width: 100, height: 100 },
      inputs: [{ id: 'msg', type: 'text', label: 'M', default: 'kept' }],
      hooks: { onInit: true },
    });
    if (p.endsWith('template.html')) return '<svg xmlns="http://www.w3.org/2000/svg"><text>{{msg}}</text></svg>';
    if (p.endsWith('hooks.js')) return 'function onInit() { return { msg: undefined, ghost: undefined }; }';
    throw new Error('tool-not-found');
  });
  const host = {
    version: '1', shell: 'cli', capabilities: [], log: () => {},
    profile: { get: async () => ({}) },
    assets: { get: async () => null, query: async () => [] },
    state: { load: async () => null, save: async () => {}, list: async () => [] },
    clipboard: {}, export: {},
  } as never;
  const rt = await createRuntime(tool, host, {});
  const msg = rt.getModel().find((i) => i.id === 'msg');
  assert.equal(msg?.value, 'kept');
  assert.equal(rt.hookErrors.length, 0);
});

test('url-mode: bleed and marks are null unless explicitly in the URL - physical units do not imply them', () => {
  // Print prep is opt-in everywhere (web panel, CLI, TUI, MCP). The engine's half:
  // an absent ?bleed=/?marks= parses to null - including on a fully physical job
  // (mm + dpi), which is a size statement, not print intent. Shells key "apply
  // print geometry" off these values, so null-by-default is what keeps an everyday
  // SVG or RGB PDF trim-sized and unmarked.
  const plain = parseUrlState('heading=Hi&format=pdf', SAMPLE_MANIFEST);
  assert.equal(plain.bleed, null);
  assert.equal(plain.marks, null);

  const physical = parseUrlState('heading=Hi&format=svg&w=210&h=297&unit=mm&dpi=300', SAMPLE_MANIFEST);
  assert.equal(physical.bleed, null, 'an A4-sized svg is not a print order');
  assert.equal(physical.marks, null);

  // ...and the explicit path still works, exactly as documented.
  const explicit = parseUrlState('heading=Hi&format=pdf&bleed=3mm&marks=crop,reg', SAMPLE_MANIFEST);
  assert.equal(explicit.bleed, '3mm');
  assert.deepEqual(explicit.marks, { crop: true, registration: true, bleed: false, colorBars: false, provenance: false });
});

test('url-mode: the video params parse totally, alias codecs, and round-trip through the serialiser', () => {
  const v = parseVideoParams(new URLSearchParams('fps=60&seconds=6&wait=1.5&codec=H.264&vq=best'));
  assert.deepEqual(v, { fps: 60, seconds: 6, wait: 1.5, codec: 'h264', quality: 'best' });
  assert.equal(hasVideoParams(v), true);
  // Junk and out-of-range values read as absent, field by field - never an error.
  const junk = parseVideoParams(new URLSearchParams('fps=0&seconds=abc&wait=99&codec=mpeg2&vq=huge'));
  assert.deepEqual(junk, { fps: null, seconds: null, wait: null, codec: null, quality: null });
  assert.equal(hasVideoParams(junk), false);
  assert.equal(hasVideoParams(parseVideoParams(new URLSearchParams(''))), false);
  // Aliases collapse onto the four names; the WebCodecs strings are the panel's option values.
  assert.equal(parseVideoParams(new URLSearchParams('codec=av01')).codec, 'av1');
  assert.equal(parseVideoParams(new URLSearchParams('codec=vp09')).codec, 'vp9');
  assert.equal(parseVideoParams(new URLSearchParams('codec=h265')).codec, 'hevc');
  assert.equal(VIDEO_CODEC_STRINGS.h264, 'avc1.640033');
  // The five names are reserved, so a tool input can never shadow them...
  for (const k of ['fps', 'seconds', 'wait', 'codec', 'vq']) assert.ok(RESERVED.has(k), `${k} is reserved`);
  // ...and the serialiser writes only what was given, in the parser's own vocabulary.
  const q = serializeUrlState([] as never, { fps: 60, seconds: 6, codec: 'avc1', vq: 'best', wait: null });
  const back = new URLSearchParams(q);
  assert.equal(back.get('fps'), '60');
  assert.equal(back.get('seconds'), '6');
  assert.equal(back.get('codec'), 'h264');
  assert.equal(back.get('vq'), 'best');
  assert.equal(back.has('wait'), false);
  // A plain link stays clean.
  assert.equal(new URLSearchParams(serializeUrlState([] as never, {})).has('fps'), false);
});

test('url-mode: _comm stays out of inputs and round-trips on every tool', () => {
  for (const manifest of [SAMPLE_MANIFEST, { inputs: [] }]) {
    const state = parseUrlState('_comm=Harbour%2Fservice-notice&heading=Hello', manifest);
    assert.equal(state.communication, 'Harbour/service-notice');
    assert.equal('_comm' in state.values, false);
    assert.equal('__communication' in state.values, false);
    const model = buildInputModel(manifest, { initial: state.values });
    const query = serializeUrlState(model, { communication: state.communication });
    assert.equal(parseUrlState(query, manifest).communication, state.communication);
    assert.equal(new URLSearchParams(serializeUrlState(model)).has('_comm'), false);
  }
  for (const value of ['', ' ', 'x'.repeat(161)]) {
    assert.equal(parseUrlState(new URLSearchParams({ _comm: value }).toString(), SAMPLE_MANIFEST).communication, null);
  }
});

test('runtime: communication warns without changing the tool output or input values', async () => {
  const { createMockHost } = await import('../packages/core/src/mock-host.ts');
  const { createTokenSet } = await import('../engine/src/tokens.ts');
  const { loadTool } = await import('../engine/src/loader.ts');
  const { savedCommunication } = await import('../engine/src/communications.ts');
  const manifest = { id: 'notice', name: 'Notice', version: '1.0.0', engineVersion: '^1.0.0', status: 'official', inputs: [{ id: 'heading', type: 'text', default: 'Service update' }], render: { width: 100, height: 100, formats: ['svg'] } };
  const tool = await loadTool('notice', async path => path.endsWith('tool.json') ? JSON.stringify(manifest) : '<svg><text>{{heading}}</text></svg>');
  const document = { $extensions: { 'com.suse.lolly': { communications: [{ id: 'service-notice', label: 'Service notice' }] } } };
  const warnings: string[] = [];
  const host = createMockHost();
  host.log = (level, message) => { if (level === 'warn') warnings.push(message); };
  let snapshots = 0;
  host.tokens = {
    get: async () => createTokenSet(document), resolve: async () => undefined, colors: async () => [], themes: async () => [],
    snapshot: async () => { snapshots++; return { document, system: null, version: null, selection: {} }; },
  };
  const plain = await createRuntime(tool, host, {});
  assert.equal(snapshots, 1, 'a new mount reads the token document once, for the tool defaults');
  const known = await createRuntime(tool, host, { __communication: 'service-notice' });
  assert.equal(snapshots, 2, 'stating a kind adds no second read on the same mount');
  const saved = await createRuntime(tool, host, {}, { savedSession: true });
  assert.equal(snapshots, 2, 'saved work with no kind reads nothing');
  await saved.destroy();
  assert.equal(known.communication, 'service-notice');
  assert.deepEqual(warnings, []);
  const unknown = await createRuntime(tool, host, { __communication: 'service-notice' }, { communication: 'not-declared' });
  assert.equal(unknown.communication, 'not-declared', 'the URL override wins over saved metadata');
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /not declared/);
  assert.equal(unknown.getHydrated(), plain.getHydrated());
  assert.equal(known.getHydrated(), plain.getHydrated());
  assert.deepEqual(unknown.getModel(), plain.getModel());
  const query = serializeUrlState(known.getModel(), { communication: known.communication });
  assert.equal(parseUrlState(query, tool.manifest).communication, savedCommunication({ __communication: known.communication }));
  await Promise.all([plain.destroy(), known.destroy(), unknown.destroy()]);
});
