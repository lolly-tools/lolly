// SPDX-License-Identifier: MPL-2.0
/**
 * Street Map (community/street-map) - GPX route import contract.
 *
 * Loads the REAL tool from disk (manifest + template + hooks) and drives it
 * through the engine. What each test pins:
 *
 *  - the parser reads namespaced tags, CRLF files, rte/rtept and wpt, and
 *    COUNTS everything it cannot use instead of dropping it in silence;
 *  - junk in is a warning, never a throw and never an invented line;
 *  - the route is projected by the SAME function the roads use - lib/map.js
 *    holds exactly one projection, and it agrees with d3's Mercator;
 *  - auto-fit is gated on an untouched viewport, so it never fights a user
 *    who has panned or zoomed;
 *  - every example, template and preset seed hydrates with no hook error.
 *
 * Run with: node --import ./tests/css-stub.mjs --test tests/street-map-gpx.test.ts
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

// street-map ships in the PUBLIC community pack and is EXCLUDED from the SUSE profile, so
// the content resolver may not answer for it at all. Load from the SOURCE pack: skip only
// when community/ isn't checked out.
const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const TOOL_DIR = join(COMMUNITY, 'street-map');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');

const PACK_MOUNTED = existsSync(COMMUNITY);
const SKIP = !PACK_MOUNTED && 'community pack not mounted';
if (PACK_MOUNTED) {
  assert.ok(existsSync(join(TOOL_DIR, 'tool.json')),
    'community/street-map/tool.json is missing - pack is mounted, so the tool was renamed or deleted');
}

const tool: any = SKIP ? null : await loadTool('street-map', fetchFile);
const MAP = SKIP ? '' : readFileSync(join(TOOL_DIR, 'lib', 'map.js'), 'utf8');

async function mount(state: Record<string, unknown>) {
  return createRuntime(tool, baseHost(), state as Record<string, any>);
}

type Line = Array<[number, number]>;

/** What the hook hands lib/map.js, read back out of the page the engine wrote. */
async function extras(state: Record<string, unknown>) {
  const rt = await mount(state);
  const read = (name: string) => (rt.getHydratedString(`{{${name}}}`) as string);
  const cfg = JSON.parse(decodeURIComponent(read('_cfg'))) as { city: string; routeLines: Line[]; routeDots: Line; routeFit: boolean };
  return {
    cfg,
    segs: cfg.routeLines,
    dots: cfg.routeDots,
    fit: cfg.routeFit,
    warning: read('routeWarning'),
    points: Number(read('routePoints')),
    lines: Number(read('routeSegments')),
    html: rt.getHydrated() as string,
  };
}

// ── Fixtures ────────────────────────────────────────────────────────────────

// Namespaced tags, CRLF line endings, closing tags rather than self-closing.
const NAMESPACED_CRLF = [
  '<?xml version="1.0"?>',
  '<gpx:gpx xmlns:gpx="http://www.topografix.com/GPX/1/1" version="1.1">',
  '<gpx:trk><gpx:name>Ride</gpx:name><gpx:trkseg>',
  '<gpx:trkpt lat="49.4530" lon="11.0740"><gpx:ele>309</gpx:ele></gpx:trkpt>',
  '<gpx:trkpt lat="49.4538" lon="11.0752"></gpx:trkpt>',
  '<gpx:trkpt lat="49.4547" lon="11.0764"></gpx:trkpt>',
  '<gpx:trkpt lat="49.4553" lon="11.0781"></gpx:trkpt>',
  '</gpx:trkseg></gpx:trk>',
  '</gpx:gpx>',
].join('\r\n');

// A plain route, no track at all - lon before lat in the attribute order, to
// prove the parser reads attributes by name and not by position.
const RTE_ONLY = `<gpx version="1.1"><rte><name>Planned</name>
 <rtept lon="11.0740" lat="49.4530"/>
 <rtept lon="11.0760" lat="49.4545"/>
 <rtept lon="11.0790" lat="49.4550"/>
</rte></gpx>`;

// Waypoints only: dots, no line.
const WPTS_ONLY = `<gpx version="1.1">
 <wpt lat="49.4530" lon="11.0740"><name>Start</name></wpt>
 <wpt lat="49.4553" lon="11.0781"><name>Coffee</name></wpt>
</gpx>`;

// One usable segment with a broken point, one single-point segment, and one
// segment that was never closed (a truncated download).
const MESSY = `<gpx version="1.1"><trk>
<trkseg>
 <trkpt lat="49.4530" lon="11.0740"/>
 <trkpt lat="north" lon="11.0752"/>
 <trkpt lat="49.4547" lon="11.0764"/>
</trkseg>
<trkseg>
 <trkpt lat="49.4553" lon="11.0781"/>
</trkseg>
<trkseg>
 <trkpt lat="49.4547" lon="11.0796"/>
 <trkpt lat="49.4536" lon="11.0798"/>
</trk></gpx>`;

const JUNK = 'Saturday: 42km along the river, felt great, no watch though.';

// ── Parsing ─────────────────────────────────────────────────────────────────

test('namespaced tags and CRLF parse to one line', { skip: SKIP }, async () => {
  const e = await extras({ route: NAMESPACED_CRLF });
  const lines = e.segs;
  assert.equal(lines.length, 1, 'one <trkseg> is one polyline');
  assert.equal(lines[0]!.length, 4);
  // GeoJSON order: lon first. A swap here would put the route in the Indian Ocean.
  assert.deepEqual(lines[0]![0], [11.074, 49.453]);
  assert.deepEqual(lines[0]![3], [11.0781, 49.4553]);
  assert.deepEqual(e.dots, [], 'no <wpt> in the file, so no dots');
  assert.equal(e.warning, '', 'a clean file warns about nothing');
  assert.equal(e.points, 4);
});

test('a route with no track (rte/rtept) still draws', { skip: SKIP }, async () => {
  const e = await extras({ route: RTE_ONLY });
  const lines = e.segs;
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0]!.map(p => p[1]), [49.453, 49.4545, 49.455]);
  assert.equal(e.warning, '');
});

test('waypoints become dots, not a line', { skip: SKIP }, async () => {
  const e = await extras({ route: WPTS_ONLY });
  assert.deepEqual(e.segs, [], 'two waypoints are not a track');
  assert.deepEqual(e.dots, [[11.074, 49.453], [11.0781, 49.4553]]);
  assert.equal(e.lines, 0);
  assert.equal(e.points, 2);
  assert.equal(e.warning, '', 'a waypoint-only file is a valid file');
});

test('what cannot be parsed is counted, and the good part still draws', { skip: SKIP }, async () => {
  const e = await extras({ route: MESSY });
  const lines = e.segs;
  assert.equal(lines.length, 1, 'the one usable segment survives');
  assert.equal(lines[0]!.length, 2, 'the point with lat="north" is out');
  // 1 single-point segment + 1 segment that was never closed.
  assert.equal(e.warning, 'Skipped 2 segments and 1 point with no usable coordinates.');
  assert.equal(e.points, 2);
});

test('an out-of-range coordinate is a bad point, not a line to nowhere', { skip: SKIP }, async () => {
  const e = await extras({
    route: '<gpx><trkseg><trkpt lat="95.1" lon="11.07"/><trkpt lat="49.45" lon="11.08"/>'
      + '<trkpt lat="49.46" lon="11.09"/></trkseg></gpx>',
  });
  assert.equal(e.segs[0]!.length, 2);
  assert.equal(e.warning, 'Skipped 1 point with no usable coordinates.');
});

test('junk in is a warning, never a throw and never an invented line', { skip: SKIP }, async () => {
  const e = await extras({ route: JUNK });
  assert.deepEqual(e.segs, []);
  assert.deepEqual(e.dots, []);
  assert.match(e.warning, /^No route points found/);
  assert.ok(e.html.includes('sm-root'), 'the map still renders');
  assert.ok(e.html.includes(e.warning), 'the notice reaches the canvas');
});

test('no route at all is silent', { skip: SKIP }, async () => {
  for (const route of ['', '   ']) {
    const e = await extras({ route });
    assert.equal(e.warning, '', `route=${JSON.stringify(route)} must not warn`);
    assert.equal(e.points, 0);
  }
});

test('trackpoints with no segment wrapper still draw as one line', { skip: SKIP }, async () => {
  // A truncated export: the opening <trkseg> is there, the closing one is not.
  const e = await extras({
    route: '<gpx><trk><trkseg>\n<trkpt lat="49.45" lon="11.07"/>\n<trkpt lat="49.46" lon="11.08"/>',
  });
  assert.equal(e.segs.length, 1);
  assert.equal(e.warning, '', 'nothing was lost, so nothing is reported');
});

test('a watch-sized track is thinned, keeping both ends', { skip: SKIP }, async () => {
  const n = 5000;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    pts.push(`<trkpt lat="${(49.45 + i * 1e-5).toFixed(5)}" lon="${(11.07 + i * 1e-5).toFixed(5)}"/>`);
  }
  const e = await extras({ route: `<gpx><trk><trkseg>${pts.join('\n')}</trkseg></trk></gpx>` });
  const line = e.segs[0]!;
  assert.ok(line.length > 100 && line.length <= 1501, `thinned to ${line.length} points`);
  assert.deepEqual(line[0], [11.07, 49.45], 'the start survives thinning');
  assert.deepEqual(line[line.length - 1], [11.11999, 49.49999], 'and so does the finish');
  assert.equal(e.warning, '', 'thinning is not a failure to report');
});

// ── Projection ──────────────────────────────────────────────────────────────

/** lib/map.js, with the parts it exposes for tests. */
function mapParts() {
  const scope: any = {};
  new Function('window', 'document', MAP)(scope, { documentElement: { lang: 'en' } });
  return scope.__smMap.parts;
}

test('the map projects a point where d3 Mercator does', { skip: SKIP }, async () => {
  const d3: any = {};
  new Function('exports', 'module', readFileSync(join(TOOL_DIR, '..', 'chart', 'lib', 'd3.min.js'), 'utf8'))(d3, { exports: d3 });
  const map = mapParts();
  const W = 900, H = 900, center: [number, number] = [11.0767, 49.4521];
  const frame = map.frameFor({ lon: center[0], lat: center[1] }, W, H);
  const proj = d3.geoMercator().center(center).scale(frame.size / (2 * Math.PI)).translate([W / 2, H / 2]);

  const e = await extras({ route: NAMESPACED_CRLF });
  for (const ll of e.segs[0]!) {
    const ours = map.project(frame, { k: 1, x: 0, y: 0 }, ...map.toWorld(...ll)), theirs = proj(ll);
    assert.ok(Math.abs(ours[0] - theirs[0]) < 1e-6 && Math.abs(ours[1] - theirs[1]) < 1e-6, `${ours} is not ${theirs}`);
  }
});

test('the route goes through the one projection, above the roads', { skip: SKIP }, () => {
  assert.equal((MAP.match(/function project\(/g) ?? []).length, 1, 'a second projection would let the route drift off the roads');
  const roads = MAP.indexOf('Roads: one path per tier');
  const route = MAP.indexOf('The route, above the roads');
  assert.ok(roads > 0 && route > roads, 'the route must be drawn after the roads, so it sits above them');
  assert.ok(MAP.slice(route, route + 200).includes('project(frame, view,'));
});

/** A city is free text and reaches a <script>, so it must arrive as data. */
test('a city name cannot break out of the page script', { skip: SKIP }, async () => {
  for (const city of ["L'Aquila", '\\', "');alert(1);('", '</script><b>', 'a\nb', '{{x}}']) {
    const e = await extras({ city });
    assert.equal(e.cfg.city, city.trim());
    const script = e.html.slice(e.html.indexOf('<script>') + 8, e.html.lastIndexOf('</script>'));
    assert.equal(script.includes('</script'), false);
    new Function(script); // it still parses
    assert.equal(JSON.parse(decodeURIComponent(/decodeURIComponent\('([^']*)'\)/.exec(script)![1]!)).city, city.trim());
  }
});

/**
 * Roads default to the brand primary. If the route did too, dropping a GPX on a
 * default map would paint the track in exactly the road colour and the user
 * would see nothing happen. The route is the one colour here that has to
 * contrast rather than conform.
 */
test('a route can never come out the same colour as the roads', { skip: SKIP }, () => {
  const byId = (id: string) => (tool.manifest.inputs as Array<Record<string, unknown>>)
    .find(i => i.id === id) as Record<string, unknown>;
  assert.notEqual(byId('routeColor').default, byId('roadColor').default,
    'same default token means an invisible route on a default map');

  const pal = mapParts().PALETTES as Record<string, Record<string, string>>;
  for (const theme of ['light', 'dark']) {
    assert.ok(pal[theme]!.route, `the ${theme} theme has no route colour to fall back to`);
    assert.notEqual(pal[theme]!.route, pal[theme]!.road, `the ${theme} route colour is the road colour`);
  }
});

test('the route inputs explain themselves briefly, and promise nothing the shell lacks', { skip: SKIP }, () => {
  for (const id of ['route', 'routeColor', 'routeWidth']) {
    const help = String(((tool.manifest.inputs as Array<Record<string, unknown>>)
      .find(i => i.id === id) as Record<string, unknown>).help ?? '');
    assert.ok(help, `${id} has no help`);
    assert.ok(help.length <= 140, `${id} help is ${help.length} chars, too long for a sidebar hint`);
    // A longtext control has no drop handler in the web shell (only asset and
    // file-picker controls do), so the copy must not offer one.
    assert.doesNotMatch(help, /\bdrop\b/i, `${id} help offers a drop target the control does not have`);
  }
});

// ── Auto-fit gating ─────────────────────────────────────────────────────────

test('auto-fit runs on an untouched viewport and never fights an explicit one', { skip: SKIP }, async () => {
  const fitOf = async (state: Record<string, unknown>) => (await extras(state)).fit;

  assert.equal(await fitOf({ route: NAMESPACED_CRLF }), true, 'default viewport + a route fits');
  assert.equal(await fitOf({ route: WPTS_ONLY }), true, 'waypoints alone are still something to frame');
  assert.equal(await fitOf({ route: NAMESPACED_CRLF, view: '2.4,-120.00,88.50' }), false,
    'a saved pan or zoom is an explicit user value');
  assert.equal(await fitOf({ route: '' }), false, 'no route, nothing to fit');
  assert.equal(await fitOf({ route: JUNK }), false, 'an unreadable file must not move the map');
});

test('the auto-fit frames the whole route', { skip: SKIP }, async () => {
  const map = mapParts();
  const frame = map.frameFor({ lon: 11.0767, lat: 49.4521 }, 900, 900);
  const e = await extras({ route: NAMESPACED_CRLF });
  const view = map.fitRoute(e.cfg, frame);
  const at = e.segs[0]!.map(ll => map.project(frame, view, ...map.toWorld(...ll)) as [number, number]);
  for (const axis of [0, 1]) {
    const values = at.map(p => p[axis]!), low = Math.min(...values), high = Math.max(...values);
    assert.ok(low >= 0 && high <= 900, 'every point is on the canvas');
    assert.ok(Math.abs((low + high) / 2 - 450) < 1e-6, 'and the route is in the middle');
  }
  assert.equal(map.fitRoute({ routeLines: [], routeDots: [] }, frame), null);
});

// ── Seeds ───────────────────────────────────────────────────────────────────

type Seed = { label: string; values: Record<string, unknown> };

function seeds(): Seed[] {
  const out: Seed[] = [];
  for (const ex of (tool.manifest.examples ?? []) as Array<{ label: string; values: Record<string, unknown> }>) {
    out.push({ label: `example ${ex.label}`, values: ex.values });
  }
  const dir = join(TOOL_DIR, 'templates');
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith('.json')) continue;
    const t = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    out.push({ label: `template ${t.id}`, values: t.values });
    for (const p of t.presets ?? []) {
      out.push({ label: `template ${t.id} preset ${p.id}`, values: { ...t.values, ...p.values } });
    }
  }
  return out;
}

test('every example, template and preset seed hydrates', { skip: SKIP }, async () => {
  const ids = new Set((tool.manifest.inputs as Array<{ id: string }>).map(i => i.id));
  const list = seeds();
  assert.ok(list.length >= 5, 'the seed sweep found nothing to check');

  for (const { label, values } of list) {
    for (const key of Object.keys(values)) {
      assert.ok(ids.has(key), `${label} seeds "${key}", which is not an input`);
    }
    const e = await extras(values);
    assert.ok(e.html.includes('sm-root'), `${label} did not render`);
    assert.equal(e.warning, '', `${label} raised a route warning`);
  }
});

test('the shipped GPX example is a loop the map can frame', { skip: SKIP }, async () => {
  const ex = (tool.manifest.examples as Array<{ label: string; values: Record<string, unknown> }>)
    .find(e => typeof e.values.route === 'string' && e.values.route);
  assert.ok(ex, 'the GPX example is gone');
  const e = await extras(ex!.values);
  const pts = e.segs[0]!;
  assert.equal(pts.length, 8, 'the example is the documented 8-point loop');
  assert.equal(e.fit, true);
  // It ends near where it started (a loop), and it is small enough to sit in
  // one canvas of streets rather than spanning the city.
  const [lon0, lat0] = pts[0]!;
  const [lonN, latN] = pts[pts.length - 1]!;
  assert.ok(Math.abs(lon0 - lonN) < 0.002 && Math.abs(lat0 - latN) < 0.002, 'the example loop closes');
  const lons = pts.map(p => p[0]);
  const lats = pts.map(p => p[1]);
  assert.ok(Math.max(...lons) - Math.min(...lons) < 0.02);
  assert.ok(Math.max(...lats) - Math.min(...lats) < 0.02);
});
