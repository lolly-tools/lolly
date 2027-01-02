// SPDX-License-Identifier: MPL-2.0
/**
 * Street Map (community/street-map/lib/map.js): the city search, the packed starter
 * cities, the vector tile reader and the framing. tests/street-map.browser.test.ts
 * covers downloads, saving and drawing in a real page.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

import { appendTile, packFeatures } from '../scripts/lib/street-map-pack.ts';
import { packPlaces } from '../scripts/lib/street-map-places.ts';
import { encodeTile } from './helpers/mvt.ts';

const LIB = join(import.meta.dirname, '../community/street-map/lib');
const SOURCE = readFileSync(join(LIB, 'map.js'), 'utf8');

type Place = { key: string; name: string; region?: string; country?: string; lon: number; lat: number; starter?: boolean };
type Shape = { kind: number; lines: Float64Array[]; box: number[] };
type Frame = { cx: number; cy: number; W: number; H: number; size: number };
type View = { k: number; x: number; y: number };
type Region = { key: string; z: number; x0: number; x1: number; y0: number; y1: number };
interface Parts {
  REGIONS: Region[];
  regionTiles(region: Region, bytes: Uint8Array): Record<string, Uint8Array>;
  STARTERS: Record<string, { name: string; lon: number; lat: number }>;
  parsePlaces(text: string): Place[];
  matchPlaces(places: Place[], text: string): Place[];
  suggestPlaces(places: Place[], text: string, limit: number): Place[];
  parseCoordinates(text: string): Place | null;
  decodePack(bytes: Uint8Array, center: number[], grid?: number): Shape[];
  decodeTile(bytes: Uint8Array, z: number, x: number, y: number): Shape[];
  toWorld(lon: number, lat: number): [number, number];
  frameFor(place: { lon: number; lat: number }, W: number, H: number): Frame;
  project(frame: Frame, view: View, x: number, y: number): [number, number];
  tilesFor(frame: Frame, view: View): Array<{ z: number; x: number; y: number; shift: number }>;
  starterCovers(frame: Frame, view: View, lat: number): boolean;
  encodeView(view: View, frame: Frame): string;
  decodeView(text: string, frame: Frame): View | null;
}

const scope: { __smMap?: { parts: Parts } } = {};
new Function('window', 'document', SOURCE)(scope, { documentElement: { lang: 'en' } });
const map = scope.__smMap!.parts;
const places = map.parsePlaces(gunzipSync(readFileSync(join(LIB, 'places.txt.gz'))).toString('utf8'));
const first = (text: string): string => { const p = map.matchPlaces(places, text)[0]; return p ? `${p.name}/${p.region}/${p.country}` : ''; };
const HOME: View = { k: 1, x: 0, y: 0 };

test('a city is found by name, in other languages, and with its region or country', () => {
  assert.equal(first('Kyoto'), 'Kyoto//JP');
  assert.equal(first('東京'), 'Tokyo//JP');
  assert.equal(first('München'), first('munich'));
  assert.equal(first('são paulo'), first('Sao Paulo'));
  assert.equal(first("Xi'an"), 'Xian/Shaanxi/CN');
  assert.equal(first('Springfield, Ohio'), 'Springfield/Ohio/US');
  assert.equal(first('Queenstown, New Zealand'), 'Queenstown/Otago/NZ');
  assert.equal(first('Queenstown, AU'), 'Queenstown/Tasmania/AU');
  assert.ok(map.matchPlaces(places, 'Springfield').length >= 5, 'every Springfield is on offer');
});

test('the Noosa poster frames North Shore, the headland and Peregian Beach with map credit', () => {
  const path = '../brands/lolly-demo/tools/street-map/templates/city-poster.json';
  const { values } = JSON.parse(readFileSync(join(import.meta.dirname, path), 'utf8'));
  const noosa = map.matchPlaces(places, values.city)[0]!;
  assert.equal(noosa.name, 'Noosa');
  assert.equal(values.showCredit, true);
  assert.equal(values.showWater, true);
  const frame = map.frameFor(noosa, 900, 900);
  const view = map.decodeView(values.view, frame);
  assert.ok(view);
  const region = map.REGIONS.find(r => r.key === 'noosa')!;
  const file = 'regions/noosa.bin.gz';
  assert.ok(readFileSync(join(LIB, '../template.html'), 'utf8').includes('/tools/street-map/lib/' + file));
  const blocks = map.regionTiles(region, gunzipSync(readFileSync(join(LIB, file))));
  const needed = map.tilesFor(frame, view);
  assert.equal(Object.keys(blocks).length, needed.length, 'only the view in the poster ships');
  const kinds = new Set<number>();
  for (const { z, x, y } of needed) {
    assert.equal(z, region.z);
    const bytes = blocks[`${x}/${y}`];
    assert.ok(bytes, `missing poster tile ${x}/${y}`);
    const size = 2 ** z;
    for (const shape of map.decodePack(bytes, [x / size, y / size], size * 4096)) kinds.add(shape.kind);
  }
  assert.ok(kinds.has(2) && kinds.has(6) && kinds.has(10), 'streets, water and parks are editable offline');
  for (const [lon, lat] of [[153.0511, -26.2733], [153.112, -26.377], [153.088, -26.471]] as const) {
    const [x, y] = map.project(frame, view, ...map.toWorld(lon, lat));
    assert.ok(x > 0 && x < frame.W && y > 0 && y < frame.H, `${lon}, ${lat} is in the map`);
  }
});

test('a regional pack keeps empty tiles, polygon rings and tile origins', () => {
  const region = { key: 'test', z: 2, x0: 1, x1: 2, y0: 3, y1: 3 };
  const out: number[] = [];
  appendTile(out, [], 2, 1, 3);
  const rings = [[0.5, 0.75, 0.75, 0.75, 0.75, 1], [0.625, 0.875, 0.625, 0.9375, 0.6875, 0.875]];
  appendTile(out, [{ kind: 6, lines: rings.map(line => new Float64Array(line)) }], 2, 2, 3);
  const blocks = map.regionTiles(region, Uint8Array.from(out));
  assert.equal(blocks['1/3']!.length, 0);
  const shapes = map.decodePack(blocks['2/3']!, [0.5, 0.75], 4 * 4096);
  assert.deepEqual(shapes.map(s => [...s.lines[0]!]), rings);
  assert.throws(() => map.regionTiles(region, Uint8Array.from(out.slice(0, -1))), /cut short/);
});

test('half a name matches nothing, so typing does not download, and is met with suggestions', () => {
  assert.deepEqual(map.matchPlaces(places, 'Kyot'), []);
  assert.equal(map.suggestPlaces(places, 'Kyot', 6)[0]!.name, 'Kyoto');
  assert.ok(map.suggestPlaces(places, 'Hong', 6).every(p => /\bHong/.test(p.name)), 'a match in the middle of a word is noise');
  assert.equal(map.suggestPlaces(places, '', 8).length, Object.keys(map.STARTERS).length, 'an empty field offers the bundled cities');
});

test('coordinates name any place, in the order map apps copy them', () => {
  assert.deepEqual({ ...map.parseCoordinates('48.8584, 2.2945')! }, { key: '48.8584,2.2945', name: '48.8584, 2.2945', lat: 48.8584, lon: 2.2945, point: true });
  assert.equal(map.parseCoordinates('-26.391 153.091')!.lon, 153.091);
  for (const bad of ['', 'Paris', '91, 0', '10, 200', '10', '1,2,3']) assert.equal(map.parseCoordinates(bad), null, bad);
});

/** Saved designs hold these keys: the City input was once a list of them. */
test('every city the tool used to bundle still opens, at the same centre', () => {
  const names = JSON.parse(readFileSync(join(import.meta.dirname, '../scripts/data/street-map-names.json'), 'utf8')) as Record<string, string[]>;
  assert.equal(Object.keys(names).length, 53);
  for (const [key, others] of Object.entries(names)) {
    const hit = map.matchPlaces(places, key)[0];
    assert.ok(hit, `"${key}" is not in the city list`);
    for (const other of others) {
      assert.ok(map.matchPlaces(places, other).some(p => p.lon === hit.lon && p.lat === hit.lat), `"${other}" does not find ${key}`);
    }
  }
  const at = (key: string) => { const p = map.matchPlaces(places, key)[0]!; return [p.lon, p.lat]; };
  assert.deepEqual(at('rome'), [12.4823, 41.8955]);
  assert.deepEqual(at('hongkong'), [114.1577, 22.282]);
  assert.deepEqual(at('washington'), [-77.0364, 38.8951]);
});

test('each starter ships its data, is in the city list at the same centre, and is named in the template', () => {
  const files = readdirSync(join(LIB, 'starters')).map(f => f.replace('.bin.gz', ''));
  assert.deepEqual(files.toSorted(), Object.keys(map.STARTERS).toSorted());
  const template = readFileSync(join(LIB, '../template.html'), 'utf8');
  for (const [key, starter] of Object.entries(map.STARTERS)) {
    const listed = map.matchPlaces(places, key)[0]!;
    assert.ok(listed.starter && listed.key === key, `${key} is not marked as bundled in the city list`);
    const shapes = map.decodePack(gunzipSync(readFileSync(join(LIB, 'starters', `${key}.bin.gz`))), map.toWorld(starter.lon, starter.lat));
    assert.ok(shapes.filter(s => s.kind < 6).length > 1000, `${key} has too few roads`);
    assert.ok(shapes.some(s => s.kind === 2), `${key} has no residential streets`);
    assert.ok(template.includes(`/tools/street-map/lib/starters/${key}.bin.gz`), `an offline pin would miss ${key}`);
  }
});

test('a pack gives back what went in, to a third of a metre', () => {
  const line: Array<[number, number]> = [[11.07, 49.45], [11.0712345, 49.4509876], [11.0712345, 49.4509876], [11.05, 49.4602]];
  const bytes = packFeatures([{ properties: { k: 'road', w: 4 }, geometry: { type: 'LineString', coordinates: line } },
    { properties: { k: 'water' }, geometry: { type: 'Polygon', coordinates: [[[11, 49], [11.1, 49], [11.1, 49.1], [11, 49]]] } }], [11.0767, 49.4521]);
  const [road, water] = map.decodePack(bytes, map.toWorld(11.0767, 49.4521));
  assert.equal(road!.kind, 4); assert.equal(water!.kind, 6);
  assert.equal(road!.lines[0]!.length, 6, 'a repeated point is dropped');
  const end = map.toWorld(11.05, 49.4602);
  assert.ok(Math.abs(road!.lines[0]![4]! - end[0]) * 40_075_017 < 0.3 && Math.abs(road!.lines[0]![5]! - end[1]) * 40_075_017 < 0.3);
});

test('the city list keeps one entry for a hand-picked city and tells a region from a repeated name', () => {
  const text = packPlaces([{ key: 'rome', label: 'Rome', country: 'IT', center: [12.4823, 41.8955], names: ['Roma'] }],
    [['Rome', 'Rome', 'IT', 'Lazio', 'Europe/Rome', 12.48, 41.89, 2_800_000], ['Rome', 'Rome', 'US', 'Georgia', 'America/New_York', -85.17, 34.26, 36_000], ['Kyoto', 'Kyoto', 'JP', 'Kyoto', 'Asia/Tokyo', 135.75, 35.03, 1_600_000]]);
  assert.deepEqual(text.split('\n'), ['Rome\t\tIT\t12.4823\t41.8955\t2800\tRoma', 'Kyoto\t\tJP\t135.75\t35.03\t1600', 'Rome\tGeorgia\tUS\t-85.17\t34.26\t36']);
});

test('a map tile is read into roads, water, buildings, parks and railways', () => {
  const line = [[[100, 100], [900, 100]]], square = [[[0, 0], [400, 0], [400, 400], [0, 400]]];
  const kinds = (layers: Parameters<typeof encodeTile>[0]) => map.decodeTile(encodeTile(layers), 14, 8000, 5000).map(s => s.kind);
  const road = (tags: Record<string, string | number>) => kinds({ transportation: [{ type: 2, tags, lines: line }] });
  assert.deepEqual(road({ class: 'motorway' }), [5]);
  assert.deepEqual(road({ class: 'motorway', ramp: 1 }), [4]);
  assert.deepEqual(road({ class: 'minor' }), [2]);
  assert.deepEqual(road({ class: 'path', subclass: 'pedestrian' }), [1]);
  assert.deepEqual(road({ class: 'path', subclass: 'footway' }), [0]);
  assert.deepEqual(road({ class: 'rail' }), [8]);
  const left: Array<Record<string, string>> = [{ class: 'transit', brunnel: 'tunnel' }, { class: 'rail', service: 'yard' }, { class: 'ferry' }, { class: 'primary_construction' }];
  for (const tags of left) assert.deepEqual(road(tags), []);
  assert.deepEqual(kinds({
    water: [{ type: 3, tags: { class: 'river' }, lines: square }, { type: 3, tags: { class: 'swimming_pool' }, lines: square }],
    waterway: [{ type: 2, tags: { class: 'river' }, lines: line }],
    building: [{ type: 3, tags: { render_height: 12 }, lines: square }],
    landcover: [{ type: 3, tags: { class: 'wood' }, lines: square }, { type: 3, tags: { class: 'farmland' }, lines: square }],
    place: [{ type: 1, tags: { class: 'city' }, lines: [[[5, 5]]] }],
  }), [6, 7, 9, 10]);
});

test('a street is cut at the tile edge, where the next tile takes over', () => {
  const [shape] = map.decodeTile(encodeTile({ transportation: [{ type: 2, tags: { class: 'minor' }, lines: [[[-64, 2048], [4160, 2048]]] }] }), 1, 1, 0);
  assert.deepEqual([...shape!.lines[0]!], [0.5, 0.25, 1, 0.25]);
  assert.deepEqual(map.decodeTile(new Uint8Array(0), 14, 1, 1), [], 'an empty tile is open sea');
  assert.throws(() => map.decodeTile(encodeTile({ water: [{ type: 3, tags: {}, lines: [[[0, 0], [9, 0], [9, 9]]] }] }).slice(0, -4), 1, 0, 0), /cut short|not readable/);
});

test('the default view spans about 700 m, and a point lands where the map says', () => {
  for (const place of [{ lon: 11.0767, lat: 49.4521 }, { lon: 103.8519, lat: 1.2897 }, { lon: 18.4241, lat: -33.9249 }]) {
    const frame = map.frameFor(place, 900, 600);
    assert.deepEqual(map.project(frame, HOME, ...map.toWorld(place.lon, place.lat)).map(n => Math.round(n)), [450, 300]);
    const east = map.project(frame, HOME, ...map.toWorld(place.lon + 350 / (111_320 * Math.cos(place.lat * Math.PI / 180)), place.lat));
    assert.ok(Math.abs(east[0] - 900) < 1.5, `350 m east of the centre is the edge, not ${east[0]}`);
  }
});

test('a view asks for few tiles at every zoom, and wraps at the date line', () => {
  const frame = map.frameFor({ lon: 2.3376, lat: 48.8606 }, 900, 900);
  for (const k of [8, 1, 0.3, 0.1, 0.03, 0.01, 0.001, 0.0002]) {
    const tiles = map.tilesFor(frame, { k, x: 450 * (1 - k), y: 450 * (1 - k) });
    assert.ok(tiles.length >= 1 && tiles.length <= 64, `zoom ${k} asks for ${tiles.length} tiles`);
  }
  assert.equal(map.tilesFor(frame, HOME)[0]!.z, 14);
  const wide = map.frameFor({ lon: 2.3, lat: 48.8 }, 3000, 900);
  assert.ok(map.tilesFor(wide, { k: 0.05, x: 1425, y: 427 }).length <= 64, 'a banner stays inside the limit too');
  const fiji = map.tilesFor(map.frameFor({ lon: 179.99, lat: -17 }, 900, 900), { k: 0.1, x: 405, y: 405 });
  assert.ok(fiji.some(t => t.shift === 1 && t.x === 0) && fiji.some(t => t.shift === 0), 'both sides of the date line are drawn');
});

test('a bundled city draws from its own data until the view leaves it', () => {
  const frame = map.frameFor({ lon: 11.0767, lat: 49.4521 }, 900, 900);
  assert.equal(map.starterCovers(frame, HOME, 49.4521), true);
  assert.equal(map.starterCovers(frame, { k: 1, x: -400, y: 0 }, 49.4521), true);
  assert.equal(map.starterCovers(frame, { k: 1, x: -2000, y: 0 }, 49.4521), false);
  assert.equal(map.starterCovers(frame, { k: 0.1, x: 405, y: 405 }, 49.4521), false);
});

test('a saved framing opens the same, on any canvas size, and older ones still read', () => {
  const frame = map.frameFor({ lon: 11.0767, lat: 49.4521 }, 900, 900), big = map.frameFor({ lon: 11.0767, lat: 49.4521 }, 1800, 1200);
  const view = { k: 2.4, x: -120, y: 88.5 }, text = map.encodeView(view, frame);
  assert.equal(text, '2.4,-120.00,88.50,900,900');
  const near = (a: View, b: View) => { for (const key of ['k', 'x', 'y'] as const) assert.ok(Math.abs(a[key] - b[key]) < 1e-6, `${key}: ${a[key]} and ${b[key]}`); };
  near(map.decodeView(text, frame)!, view);
  near(map.decodeView('2.4,-120.00,88.50', frame)!, view);
  /* The same spot is in the middle of both canvases. */
  const back = map.decodeView(text, big)!, spot = map.toWorld(11.0761, 49.4517);
  const a = map.project(frame, view, ...spot), b = map.project(big, back, ...spot);
  assert.ok(Math.abs((a[0] - 450) * 2 - (b[0] - 900)) < 1e-6 && Math.abs((a[1] - 450) * 2 - (b[1] - 600)) < 1e-6);
  for (const bad of ['', 'x', '0,1,2', '1,2', '1,NaN,3']) assert.equal(map.decodeView(bad, frame), null, bad);
});
