// SPDX-License-Identifier: MPL-2.0
/**
 * Street Map: finds a place, loads its map and draws it.
 *
 * The template loads this file once and calls `window.__smMap.mount(root, cfg)` on
 * every render. These sources feed one drawing:
 *
 *   lib/starters/<key>.bin.gz  a dozen city centres that ship with the tool, so it
 *                              draws with no connection.
 *   lib/regions/<key>.bin.gz  a single zoom level of a wider area, including parks.
 *   lib/places.txt.gz          the city list, searched on the device.
 *   OpenFreeMap                vector map tiles made from OpenStreetMap data, for every
 *                              other place and for wider views. Only the tiles in view
 *                              are asked for, and each is kept in IndexedDB, so an area
 *                              is downloaded once. Their terms (openfreemap.org/tos)
 *                              allow this up to four requests at a time.
 *
 * All geometry is held in "world" coordinates: Web Mercator as fractions of the whole
 * world, 0 to 1 from the north-west corner. One function turns them into canvas pixels
 * for roads, water and the GPX route alike, so a route cannot drift off its streets.
 */
(function () {
  'use strict';
  if (window.__smMap) return;

  var LIB = '/tools/street-map/lib/';
  /** Cities that ship with the tool. */
  var STARTERS = {
    nuremberg: { name: 'Nuremberg', country: 'DE', lon: 11.0767, lat: 49.4521 },
    berlin: { name: 'Berlin', country: 'DE', lon: 13.405, lat: 52.52 },
    paris: { name: 'Paris', country: 'FR', lon: 2.3376, lat: 48.8606 },
    london: { name: 'London', country: 'GB', lon: -0.1276, lat: 51.5072 },
    amsterdam: { name: 'Amsterdam', country: 'NL', lon: 4.8952, lat: 52.3702 },
    newyork: { name: 'New York', region: 'New York', country: 'US', lon: -73.9857, lat: 40.7484 },
    tokyo: { name: 'Tokyo', country: 'JP', lon: 139.7671, lat: 35.6812 },
    singapore: { name: 'Singapore', country: 'SG', lon: 103.8519, lat: 1.2897 },
    sydney: { name: 'Sydney', region: 'New South Wales', country: 'AU', lon: 151.2093, lat: -33.8688 },
    brisbane: { name: 'Brisbane', region: 'Queensland', country: 'AU', lon: 153.0251, lat: -27.4698 },
    saopaulo: { name: 'São Paulo', country: 'BR', lon: -46.6388, lat: -23.5475 },
    capetown: { name: 'Cape Town', country: 'ZA', lon: 18.4241, lat: -33.9249 },
  };
  var STARTER_REACH_M = 1100;  /* how far their data runs from the centre */
  /* Inclusive tile bounds. The clip builder reads the same table. */
  var REGIONS = [
    { key: 'noosa', z: 13, x0: 7576, x1: 7582, y0: 4715, y1: 4721 },
  ];

  var TILE_ORIGIN = 'https://tiles.openfreemap.org';
  var TILE_INDEX = TILE_ORIGIN + '/planet';
  var MAX_TILE_ZOOM = 14;
  var MAX_TILES = 64;          /* in one view */
  var PARALLEL = 4;
  var KEEP_TILES = 1500;       /* on the device; the oldest go first */

  var EQUATOR_M = 40075016.686;
  var BASE_SPAN_M = 700;       /* about 5 city blocks across the canvas at zoom 1 */
  var ZOOM_MIN = 0.0002;       /* a continent */
  var ZOOM_MAX = 8;
  var PACK_GRID = Math.pow(2, 27); /* scripts/lib/street-map-pack.ts */

  var CREDIT_OSM = '© OpenStreetMap contributors';
  var CREDIT_TILES = 'OpenFreeMap © OpenMapTiles © OpenStreetMap contributors';

  /* Shape kinds. 0 to 5 are road tiers, thinnest first. */
  var WATER = 6, WATERWAY = 7, RAIL = 8, BUILDING = 9, GREEN = 10;
  /* Stroke width in px per road tier, before the weight sliders. */
  var TIER_W = [0.4, 0.6, 1.0, 1.5, 2.0, 2.6];

  /* The route is the one colour that must contrast with the roads. `mat`, `band` and
     `rule` belong to the frames; `grid` is the blueprint theme's drafting grid. */
  var PALETTES = {
    light: { bg: '#f5f2ec', road: '#2e2c29', water: '#bcd6e8', waterLine: '#8fb8d4', route: '#d9480f', ink: '#1f1d1a', muted: '#645f57', rule: '#d6cfc4', mat: '#faf8f4', band: '#f5f2ec', bandInk: '#1f1d1a', grid: '', building: '#ddd6c9', green: '#d3dfc0', rail: '#9a948a' },
    dark: { bg: '#10131a', road: '#d7dde4', water: '#16323f', waterLine: '#2c5870', route: '#ff922b', ink: '#edf1f5', muted: '#98a3b3', rule: '#2a3140', mat: '#0a0d12', band: '#10131a', bandInk: '#edf1f5', grid: '', building: '#232a35', green: '#1b2f26', rail: '#6d7683' },
    sanctuary: { bg: '#f3efe6', road: '#3a332b', water: '#c9d8dc', waterLine: '#9bb4bc', route: '#b8532a', ink: '#2b241d', muted: '#6f6559', rule: '#d2c7b6', mat: '#faf8f3', band: '#efe8db', bandInk: '#2b241d', grid: '', building: '#dfd6c6', green: '#d5dcc2', rail: '#9c8f7e' },
    blueprint: { bg: '#0f2438', road: '#e5eff8', water: '#173859', waterLine: '#5b94c7', route: '#f5a623', ink: '#f0f6fc', muted: '#9ab9d6', rule: '#4e7ea8', mat: '#0b1b2b', band: '#091724', bandInk: '#f0f6fc', grid: '#1e4366', building: '#21405c', green: '#14403f', rail: '#7a9dbd' },
    transit: { bg: '#f8fafc', road: '#1f2937', water: '#93c5fd', waterLine: '#2563eb', route: '#dc2626', ink: '#0f172a', muted: '#475569', rule: '#cbd5e1', mat: '#ffffff', band: '#0f172a', bandInk: '#f8fafc', grid: '', building: '#dfe5ec', green: '#c3e6c9', rail: '#7c8a9c' },
    poster: { bg: '#f4f1ea', road: '#1c1f24', water: '#cbd5e1', waterLine: '#64748b', route: '#c81e3a', ink: '#111827', muted: '#525866', rule: '#2c313a', mat: '#fdfcfa', band: '#1c1f24', bandInk: '#f4f1ea', grid: '', building: '#dcd7cc', green: '#cfd8bd', rail: '#8b8a88' },
    nordic: { bg: '#edf1f2', road: '#46535b', water: '#cad8de', waterLine: '#94aeb8', route: '#b8503c', ink: '#222c33', muted: '#64737d', rule: '#c6cfd4', mat: '#f8fafb', band: '#e3e9ec', bandInk: '#222c33', grid: '', building: '#d8dfe2', green: '#cedacf', rail: '#96a3aa' },
    'high-contrast': { bg: '#ffffff', road: '#000000', water: '#bfd7f5', waterLine: '#0044cc', route: '#b80000', ink: '#000000', muted: '#333333', rule: '#000000', mat: '#ffffff', band: '#000000', bandInk: '#ffffff', grid: '', building: '#d9d9d9', green: '#bfe3c4', rail: '#6b6b6b' },
  };

  /* ── Places ─────────────────────────────────────────────────────────────────── */

  function fold(text) {
    return String(text == null ? '' : text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  }

  var regionNames = null;
  function countryName(code) {
    try {
      regionNames = regionNames || new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'region' });
      return regionNames.of(code) || code;
    } catch (e) { return code; }
  }

  function placeLabel(place) {
    return [place.name, place.region, place.country && countryName(place.country)].filter(function (part, i, all) { return part && all.indexOf(part) === i; }).join(', ');
  }
  /** What the City field holds for a place: short, but enough to find the same one again. */
  function placeValue(place, twins) {
    return twins ? [place.name, place.region, place.country].filter(Boolean).join(', ') : place.name;
  }

  /** "lat, lon" in decimal degrees, the order map apps copy. */
  function parseCoordinates(text) {
    var m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
    if (!m) return null;
    var lat = Number(m[1]), lon = Number(m[2]);
    if (Math.abs(lat) > 85 || Math.abs(lon) > 180) return null;
    return { key: lat + ',' + lon, name: text.trim(), lat: lat, lon: lon, point: true };
  }

  function starterFor(text) {
    var key = fold(text);
    return Object.prototype.hasOwnProperty.call(STARTERS, key) ? Object.assign({ key: key, starter: true }, STARTERS[key]) : null;
  }

  function parsePlaces(text) {
    return text.split('\n').map(function (row) {
      var f = row.split('\t');
      var starter = starterFor(f[0]);
      var place = { name: f[0], region: f[1], country: f[2], lon: Number(f[3]), lat: Number(f[4]), population: Number(f[5]) };
      if (starter && starter.country === place.country && starter.lon === place.lon) { place.starter = true; place.key = starter.key; }
      else place.key = fold(f[0]) + '@' + f[4] + ',' + f[3];
      place.names = [fold(f[0])].concat((f[6] || '').split('|').filter(Boolean).map(fold));
      place.later = f[0].split(/[\s-]+/).slice(1).map(fold); /* "Leone" finds San Leone */
      return place;
    });
  }

  /** Every place a text names exactly, the largest first: "Springfield", "Springfield, Ohio",
   *  "Springfield, US". The list is already ordered by size. */
  function matchPlaces(places, text) {
    var whole = fold(text);
    if (!whole) return [];
    var hits = places.filter(function (p) { return p.names.indexOf(whole) >= 0; });
    var parts = String(text).split(',').map(fold).filter(Boolean);
    if (hits.length || parts.length < 2) return hits;
    return places.filter(function (p) {
      return p.names.indexOf(parts[0]) >= 0 && parts.slice(1).every(function (q) {
        return q === fold(p.region) || q === fold(p.country) || q === fold(countryName(p.country));
      });
    });
  }

  /** Places whose name starts with the text, then those with a later word that does. */
  function suggestPlaces(places, text, limit) {
    var q = fold(String(text).split(',')[0]);
    if (!q) return places.filter(function (p) { return p.starter; });
    var starts = [], holds = [];
    for (var i = 0; i < places.length && starts.length < limit; i++) {
      var names = places[i].names;
      if (names.some(function (n) { return n.indexOf(q) === 0; })) starts.push(places[i]);
      else if (holds.length < limit && places[i].later.some(function (n) { return n.indexOf(q) === 0; })) holds.push(places[i]);
    }
    return starts.concat(holds).slice(0, limit);
  }

  /* ── Loading ────────────────────────────────────────────────────────────────── */

  var loads = {};
  /** One shared load per key. A failure is forgotten, so the next render tries again. */
  function once(key, run) {
    if (!loads[key]) loads[key] = run().catch(function (e) { delete loads[key]; throw e; });
    return loads[key];
  }

  /* A server that sends a .gz file with Content-Encoding: gzip hands over the content
     already inflated, so the first two bytes decide which one arrived. */
  function readGzip(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(function (buffer) {
      var bytes = new Uint8Array(buffer);
      if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
      return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        .then(function (b) { return new Uint8Array(b); });
    });
  }

  var placesNow = null;
  function loadPlaces() {
    return once('places', function () {
      return readGzip(LIB + 'places.txt.gz').then(function (bytes) {
        placesNow = parsePlaces(new TextDecoder().decode(bytes));
        return placesNow;
      });
    });
  }

  /** A shape: its kind, its rings or line as flat world coordinates, and its box. */
  function shape(kind, lines) {
    var box = [Infinity, Infinity, -Infinity, -Infinity];
    lines.forEach(function (line) {
      for (var i = 0; i < line.length; i += 2) {
        if (line[i] < box[0]) box[0] = line[i];
        if (line[i] > box[2]) box[2] = line[i];
        if (line[i + 1] < box[1]) box[1] = line[i + 1];
        if (line[i + 1] > box[3]) box[3] = line[i + 1];
      }
    });
    return { kind: kind, lines: lines, box: box };
  }

  function toWorld(lon, lat) {
    var sin = Math.sin(lat * Math.PI / 180);
    return [lon / 360 + 0.5, 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)];
  }

  function decodePack(bytes, center, grid) {
    grid = grid || PACK_GRID;
    var at = 0, shapes = [];
    function next() {
      var value = 0, scale = 1, b;
      do { b = bytes[at++]; value += (b & 127) * scale; scale *= 128; } while (b > 127);
      return value % 2 ? -(value + 1) / 2 : value / 2;
    }
    while (at < bytes.length) {
      var kind = next(), count = next(), x = 0, y = 0, line = new Float64Array(count * 2);
      for (var i = 0; i < count; i++) {
        x += next(); y += next();
        line[i * 2] = center[0] + x / grid;
        line[i * 2 + 1] = center[1] + y / grid;
      }
      shapes.push(shape(kind, [line]));
    }
    return shapes;
  }

  var packs = {};
  function loadStarter(place) {
    return once('starter:' + place.key, function () {
      return readGzip(LIB + 'starters/' + place.key + '.bin.gz').then(function (bytes) {
        packs[place.key] = decodePack(bytes, toWorld(place.lon, place.lat));
        return packs[place.key];
      });
    });
  }

  /* ── Vector tiles ───────────────────────────────────────────────────────────── */

  /** A protocol buffer reader with just the field types a vector tile uses. */
  function Reader(bytes) { this.b = bytes; this.at = 0; }
  Reader.prototype.varint = function () {
    var value = 0, scale = 1, b;
    do {
      if (this.at >= this.b.length) throw new Error('The map tile is cut short');
      b = this.b[this.at++]; value += (b & 127) * scale; scale *= 128;
    } while (b > 127);
    return value;
  };
  Reader.prototype.bytes = function () {
    var n = this.varint(), from = this.at;
    this.at += n;
    if (this.at > this.b.length) throw new Error('The map tile is cut short');
    return this.b.subarray(from, this.at);
  };
  Reader.prototype.fields = function (visit) {
    while (this.at < this.b.length) {
      var tag = this.varint(), field = Math.floor(tag / 8), type = tag & 7, from = this.at;
      visit(field, this, type);
      if (this.at !== from) continue;
      if (type === 0) this.varint();
      else if (type === 2) this.bytes();
      else if (type === 1) this.at += 8;
      else if (type === 5) this.at += 4;
      else throw new Error('The map tile is not readable');
    }
  };
  function packed(bytes) {
    var r = new Reader(bytes), out = [];
    while (r.at < bytes.length) out.push(r.varint());
    return out;
  }

  var ROAD_TIER = { motorway: 5, trunk: 5, primary: 4, secondary: 3, tertiary: 2, minor: 2, service: 1, busway: 1, raceway: 1, track: 0, path: 0 };
  var GREEN_CLASS = { grass: 1, wood: 1, wetland: 1, cemetery: 1, pitch: 1 };
  var LAYERS = { transportation: 1, water: 1, waterway: 1, building: 1, landcover: 1, landuse: 1 };

  /** Which kind of shape an OpenMapTiles feature is, or -1 to leave it out. */
  function kindOf(layer, type, p) {
    if (layer === 'water') return type === 3 && p.class !== 'swimming_pool' && p.brunnel !== 'tunnel' ? WATER : -1;
    if (layer === 'waterway') return type === 2 && p.brunnel !== 'tunnel' ? WATERWAY : -1;
    if (layer === 'building') return type === 3 ? BUILDING : -1;
    if (layer === 'landcover' || layer === 'landuse') return type === 3 && GREEN_CLASS[p.class] ? GREEN : -1;
    if (type !== 2) return -1;
    if (p.class === 'rail' || p.class === 'transit') return p.brunnel === 'tunnel' || p.service ? -1 : RAIL;
    var tier = ROAD_TIER[p.class];
    if (tier === undefined) return -1;
    if (p.class === 'path' && p.subclass === 'pedestrian') return 1;
    return p.ramp && tier > 3 ? tier - 1 : tier;
  }

  function decodeTile(bytes, z, tx, ty) {
    var shapes = [], size = Math.pow(2, z);
    new Reader(bytes).fields(function (field, r) {
      if (field !== 3) return;
      var name = '', extent = 4096, keys = [], values = [], features = [];
      new Reader(r.bytes()).fields(function (f, l) {
        if (f === 1) name = new TextDecoder().decode(l.bytes());
        else if (f === 2) features.push(l.bytes());
        else if (f === 3) keys.push(new TextDecoder().decode(l.bytes()));
        else if (f === 5) extent = l.varint() || 4096;
        else if (f === 4) {
          var value = null;
          new Reader(l.bytes()).fields(function (vf, v) {
            if (vf === 1) value = new TextDecoder().decode(v.bytes());
            else if (vf >= 4) value = v.varint();
          });
          values.push(value);
        }
      });
      if (!LAYERS[name]) return;
      features.forEach(function (feature) {
        var type = 0, tags = [], geometry = [];
        new Reader(feature).fields(function (f, g) {
          if (f === 2) tags = packed(g.bytes());
          else if (f === 3) type = g.varint();
          else if (f === 4) geometry = packed(g.bytes());
        });
        var props = {};
        for (var t = 0; t + 1 < tags.length; t += 2) props[keys[tags[t]]] = values[tags[t + 1]];
        var kind = kindOf(name, type, props);
        if (kind < 0) return;
        var lines = readGeometry(geometry);
        /* Lines are cut at the tile's edge, so a street that crosses it is drawn once. */
        if (type === 2) lines = lines.reduce(function (out, line) { return out.concat(clipLine(line, extent)); }, []);
        if (!lines.length) return;
        shapes.push(shape(kind, lines.map(function (line) {
          var out = new Float64Array(line.length);
          for (var i = 0; i < line.length; i += 2) {
            out[i] = (tx + line[i] / extent) / size;
            out[i + 1] = (ty + line[i + 1] / extent) / size;
          }
          return out;
        })));
      });
    });
    return shapes;
  }

  function readGeometry(codes) {
    var lines = [], line = null, x = 0, y = 0, i = 0;
    function step() { var n = codes[i++]; return n % 2 ? -(n + 1) / 2 : n / 2; }
    while (i < codes.length) {
      var command = codes[i] & 7, count = Math.floor(codes[i] / 8); i++;
      if (command === 7) continue;
      for (; count > 0 && i + 1 < codes.length; count--) {
        x += step(); y += step();
        if (command === 1) { line = [x, y]; lines.push(line); } else if (line) line.push(x, y);
      }
    }
    return lines.filter(function (l) { return l.length > 3; });
  }

  /** The parts of a line inside a square tile. */
  function clipLine(line, extent) {
    var out = [], part = null;
    for (var i = 0; i + 3 < line.length; i += 2) {
      var ax = line[i], ay = line[i + 1], dx = line[i + 2] - ax, dy = line[i + 3] - ay, t0 = 0, t1 = 1;
      var sides = [[-dx, ax], [dx, extent - ax], [-dy, ay], [dy, extent - ay]];
      for (var s = 0; s < 4 && t0 <= t1; s++) {
        var p = sides[s][0], q = sides[s][1];
        if (p === 0) { if (q < 0) t0 = 2; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p);
      }
      if (t0 > t1) { part = null; continue; }
      if (!part || t0 > 0) { part = [ax + dx * t0, ay + dy * t0]; out.push(part); }
      part.push(ax + dx * t1, ay + dy * t1);
      if (t1 < 1) part = null;
    }
    return out;
  }

  /* Saved tiles. Every step is allowed to fail: without storage the map still draws,
     it is only downloaded again next time. */
  function openStore() {
    return once('store', function () {
      return new Promise(function (resolve, reject) {
        var request = indexedDB.open('lolly-street-map', 1);
        request.onupgradeneeded = function () { request.result.createObjectStore('tiles').createIndex('at', 'at'); };
        request.onsuccess = function () {
          /* Let "Clear all data" delete the database while a map is open. */
          request.result.onversionchange = function () { request.result.close(); delete loads.store; };
          resolve(request.result);
        };
        request.onerror = request.onblocked = function () { reject(request.error || new Error('Storage is not available')); };
      });
    });
  }
  function readSaved(key) {
    return openStore().then(function (db) {
      return new Promise(function (resolve) {
        var get = db.transaction('tiles').objectStore('tiles').get(key);
        get.onsuccess = function () { resolve(get.result ? get.result.bytes : null); };
        get.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }
  function save(key, bytes) {
    openStore().then(function (db) {
      var store = db.transaction('tiles', 'readwrite').objectStore('tiles');
      store.put({ at: Date.now(), bytes: bytes }, key);
      var count = store.count();
      count.onsuccess = function () {
        var extra = count.result - KEEP_TILES;
        if (extra <= 0) return;
        store.index('at').openCursor().onsuccess = function (event) {
          var cursor = event.target.result;
          if (!cursor || extra-- <= 0) return;
          cursor.delete(); cursor.continue();
        };
      };
    }).catch(function () { /* the tile is drawn, only not kept */ });
  }

  var waiting = [], active = 0, wanted = {};
  /** Run at most PARALLEL downloads at once. One that nobody is looking at any more when
   *  its turn comes is dropped, so passing over an area does not download it. */
  function queued(key, run) {
    return new Promise(function (resolve, reject) {
      waiting.push({
        go: function () {
          if (!(wanted[key] && wanted[key]())) { reject(new Error('No longer in view')); next(); return; }
          active++;
          run().then(resolve, reject).finally(function () { active--; next(); });
        },
      });
      next();
    });
    function next() { if (active < PARALLEL && waiting.length) waiting.shift().go(); }
  }

  /** The address of the current map build. It changes about weekly, so it is asked for. */
  function tileAddress() {
    return once('index', function () {
      return fetch(TILE_INDEX).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (index) {
        var address = index && index.tiles && index.tiles[0];
        if (typeof address !== 'string' || address.indexOf(TILE_ORIGIN + '/') !== 0) throw new Error('The map service sent an unknown address');
        return address;
      });
    });
  }

  var tiles = new Map(); /* decoded, newest last */
  /* Keep the region packed. Each tile is one length-prefixed starter pack at
     the source resolution. Decode just the tiles in view, including empty sea. */
  function regionTiles(region, bytes) {
    var reader = new Reader(bytes), blocks = {};
    for (var x = region.x0; x <= region.x1; x++) {
      for (var y = region.y0; y <= region.y1; y++) blocks[x + '/' + y] = reader.bytes();
    }
    if (reader.at !== bytes.length) throw new Error('Unexpected map data');
    return blocks;
  }
  function regionTile(region, x, y) {
    return once('region:' + region.key, function () {
      return readGzip(LIB + 'regions/' + region.key + '.bin.gz').then(function (bytes) {
        return regionTiles(region, bytes);
      });
    }).then(function (blocks) {
      var size = Math.pow(2, region.z);
      return decodePack(blocks[x + '/' + y], [x / size, y / size], size * 4096);
    });
  }
  function rememberTile(key, shapes) {
    tiles.set(key, shapes);
    if (tiles.size > 256) tiles.delete(tiles.keys().next().value);
    return shapes;
  }
  function loadTile(z, x, y, inView) {
    var key = z + '/' + x + '/' + y;
    wanted[key] = inView;
    return once('tile:' + key, function () {
      var region = REGIONS.find(function (r) { return z === r.z && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; });
      if (region) return regionTile(region, x, y).catch(download);
      return download();
    }).then(function (shapes) { return rememberTile(key, shapes); })
      .finally(function () { delete loads['tile:' + key]; delete wanted[key]; });

    function download() {
      return readSaved(key).then(function (saved) {
        if (saved) return saved;
        if (navigator.onLine === false) throw new Error('You are offline');
        return queued(key, function () {
          return tileAddress().then(function (address) {
            return fetch(address.replace('{z}', z).replace('{x}', x).replace('{y}', y));
          }).then(function (r) {
            if (r.status === 404 || r.status === 204) return new Uint8Array(0); /* open sea */
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.arrayBuffer().then(function (b) { return new Uint8Array(b); });
          });
        }).then(function (bytes) { save(key, bytes); return bytes; });
      }).then(function (bytes) { return decodeTile(bytes, z, x, y); });
    }
  }

  /* ── The view ───────────────────────────────────────────────────────────────── */

  /** The part of the canvas the map shows through. Full bleed is all of it. */
  function openingFor(style, W, H) {
    var r = Math.min(W, H) * 0.345;
    if (style === 'matted') return { x: 56, y: 56, w: W - 112, h: H - 216 };
    if (style === 'poster') return { x: 36, y: 36, w: W - 72, h: H - 196 };
    if (style === 'medallion') return { x: W / 2 - r, y: H * 0.435 - r, w: r * 2, h: r * 2 };
    return { x: 0, y: 0, w: W, h: H };
  }
  /** How the map sits on the world: `size` is the world's width in px at zoom 1, and W and H
   *  are the opening's. A view is measured inside the opening, so it keeps its middle when
   *  the frame changes. Only drawing adds the opening's own place, ox and oy. */
  function frameFor(place, canvasW, canvasH, style) {
    var center = toWorld(place.lon, place.lat), o = openingFor(style, canvasW, canvasH);
    return {
      cx: center[0], cy: center[1], W: o.w, H: o.h, ox: o.x, oy: o.y, canvasW: canvasW, canvasH: canvasH,
      size: EQUATOR_M * Math.cos(place.lat * Math.PI / 180) * o.w / BASE_SPAN_M,
    };
  }
  function project(frame, view, wx, wy) {
    return [((wx - frame.cx) * frame.size + frame.W / 2) * view.k + view.x, ((wy - frame.cy) * frame.size + frame.H / 2) * view.k + view.y];
  }
  /** The world box the map shows, grown by `margin` px on every side. */
  function viewBox(frame, view, margin) {
    function wx(px) { return ((px - view.x) / view.k - frame.W / 2) / frame.size + frame.cx; }
    function wy(px) { return ((px - view.y) / view.k - frame.H / 2) / frame.size + frame.cy; }
    return [wx(-margin), wy(-margin), wx(frame.W + margin), wy(frame.H + margin)];
  }

  /** The tiles a view needs. Wider views use lower zooms, where minor roads are left out. */
  function tilesFor(frame, view) {
    var box = viewBox(frame, view, 0), span = box[2] - box[0];
    var z = Math.max(0, Math.min(MAX_TILE_ZOOM, Math.round(Math.log2(4.5 / span))));
    for (;; z--) {
      var n = Math.pow(2, z), last = n - 1;
      var x0 = Math.floor(box[0] * n), x1 = Math.floor(box[2] * n);
      var y0 = Math.max(0, Math.floor(box[1] * n)), y1 = Math.min(last, Math.floor(box[3] * n));
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > MAX_TILES && z > 0) continue;
      var list = [];
      for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) {
        var wrapped = ((x % n) + n) % n;
        list.push({ z: z, x: wrapped, y: y, shift: (x - wrapped) / n, key: z + '/' + wrapped + '/' + y });
      }
      return list;
    }
  }

  /** A starter city's own data is enough while the view stays on it. */
  function starterCovers(frame, view, lat) {
    if (view.k < 0.3) return false;
    var reach = STARTER_REACH_M / (EQUATOR_M * Math.cos(lat * Math.PI / 180)), box = viewBox(frame, view, 0);
    var w = Math.min(box[2], frame.cx + reach) - Math.max(box[0], frame.cx - reach);
    var h = Math.min(box[3], frame.cy + reach) - Math.max(box[1], frame.cy - reach);
    return w > 0 && h > 0 && w * h >= 0.8 * (box[2] - box[0]) * (box[3] - box[1]);
  }

  /* `view` is saved as "zoom,x,y,width,height". Maps saved before the size was kept hold
     only the first three, and open as they always did. */
  function encodeView(view, frame) {
    return [Number(view.k.toPrecision(6)), view.x.toFixed(2), view.y.toFixed(2), frame.W, frame.H].join(',');
  }
  function decodeView(text, frame) {
    var p = String(text || '').split(',').map(Number);
    if (p.length < 3 || !(p[0] > 0) || !p.every(isFinite)) return null;
    var k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, p[0])), W = p[3] || frame.W, H = p[4] || frame.H;
    if (!p[3]) { p[1] += frame.ox * (k - 1); p[2] += frame.oy * (k - 1); }
    /* The same middle point and span in an opening of another size. */
    var u = ((W / 2 - p[1]) / k - W / 2) / W, v = ((H / 2 - p[2]) / k - H / 2) / W;
    return { k: k, x: frame.W / 2 - k * (u * frame.W + frame.W / 2), y: frame.H / 2 - k * (v * frame.W + frame.H / 2) };
  }

  /** Streets thin out as the map zooms away, or a whole city would be one block of ink. */
  function strokeScale(k) { return Math.max(0.2, Math.min(1, k / 0.3)); }

  /* ── Drawing ────────────────────────────────────────────────────────────────── */

  var SVG = 'http://www.w3.org/2000/svg';
  function el(name, attrs, parent) {
    var node = document.createElementNS(SVG, name);
    Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  function linePath(frame, view, line, shift, closed) {
    var d = '', lx = 0, ly = 0, last = line.length - 2;
    for (var i = 0; i <= last; i += 2) {
      var p = project(frame, view, line[i] + shift, line[i + 1]);
      /* Points under a sixth of a pixel apart say nothing, and a wide view has many. */
      if (i > 0 && i < last && Math.abs(p[0] - lx) + Math.abs(p[1] - ly) < 0.15) continue;
      lx = p[0]; ly = p[1];
      d += (i ? 'L' : 'M') + Math.round((lx + frame.ox) * 100) / 100 + ',' + Math.round((ly + frame.oy) * 100) / 100;
    }
    return closed ? d + 'Z' : d;
  }

  /* Use the same hundredths of a pixel as linePath. Subtract the combined
     water from the page once. Nonzero winding keeps islands and joins the
     overlapping margins of neighbouring tiles without cutting seams. */
  function cutLand(frame, rings) {
    var clip = window.LollyMapCutout;
    function combine(subject, mask, op) {
      var cutter = new clip.Clipper64(), result = [];
      cutter.preserveCollinear = false;
      cutter.addSubject(subject);
      cutter.addClip(mask);
      if (!cutter.execute(op, clip.FillRule.NonZero, result)) throw new Error('Could not cut the coastline.');
      return result;
    }
    var x = Math.round(frame.ox * 100), y = Math.round(frame.oy * 100);
    var right = Math.round((frame.ox + frame.W) * 100), bottom = Math.round((frame.oy + frame.H) * 100);
    var page = [[{ x: x, y: y }, { x: right, y: y }, { x: right, y: bottom }, { x: x, y: bottom }]];
    var land = combine(page, rings[WATER] || [], clip.ClipType.Difference);
    function path(polygons) {
      return polygons.map(function (ring) {
        return ring.map(function (p, i) { return (i ? 'L' : 'M') + p.x / 100 + ',' + p.y / 100; }).join('') + 'Z';
      }).join('');
    }
    var fills = { land: path(land) };
    [GREEN, BUILDING].forEach(function (kind) {
      if (rings[kind] && land.length) fills[kind] = path(combine(rings[kind], land, clip.ClipType.Intersection));
    });
    return fills;
  }

  /** One path per kind, holding only the shapes near the canvas. */
  function pathsFor(sources, frame, view, cfg) {
    var box = viewBox(frame, view, frame.W * 0.12), paths = [], rings = [];
    sources.forEach(function (source) {
      source.shapes.forEach(function (s) {
        var b = s.box, dx = source.shift || 0;
        if (b[2] + dx < box[0] || b[0] + dx > box[2] || b[3] < box[1] || b[1] > box[3]) return;
        var closed = s.kind === WATER || s.kind === BUILDING || s.kind === GREEN;
        if (cfg.landOnly && s.kind !== WATER) return;
        if ((s.kind === GREEN && !cfg.showParks) || (s.kind === BUILDING && !cfg.showBuildings)) return;
        if (s.kind === WATERWAY && !cfg.showWater) return;
        if (cfg.cutWater && closed) {
          var polygons = rings[s.kind] || (rings[s.kind] = []);
          s.lines.forEach(function (line) {
            var points = [];
            for (var j = 0; j < line.length; j += 2) {
              var p = project(frame, view, line[j] + dx, line[j + 1]);
              points.push({ x: Math.round((p[0] + frame.ox) * 100), y: Math.round((p[1] + frame.oy) * 100) });
            }
            polygons.push(points);
          });
          return;
        }
        for (var i = 0; i < s.lines.length; i++) (paths[s.kind] = paths[s.kind] || []).push(linePath(frame, view, s.lines[i], dx, closed));
      });
    });
    var result = paths.map(function (list) { return list.join(''); });
    if (cfg.cutWater) Object.assign(result, cutLand(frame, rings));
    return result;
  }

  /* Move one group of vectors inside the existing opening. The scale follows
     the camera, while the title, attribution and saved centre stay put. */
  function pose(map, t) {
    var f = map.frame, plate = map.plate;
    if (!plate) return;
    if (map.cfg.motion === 'glide') {
      var phase = 2 * Math.PI * t, progress = 0.5 - 0.5 * Math.cos(phase);
      if (!progress) {
        plate.removeAttribute('transform');
        drawScale(map);
        return;
      }
      /* Stay inside the saved bounds so every frame uses the same tiles. */
      var zoom = 1 + 0.32 * progress;
      var dx = (1 - zoom) * f.W * (0.52 + 0.24 * Math.sin(phase));
      var dy = (1 - zoom) * f.H * (0.46 - 0.23 * Math.cos(phase));
      plate.setAttribute('transform', 'translate(' + (dx + f.ox * (1 - zoom)) + ',' + (dy + f.oy * (1 - zoom)) + ') scale(' + zoom + ')');
      drawScale(map, { k: map.view.k * zoom, x: map.view.x * zoom + dx, y: map.view.y * zoom + dy });
    } else {
      /* Print the inks in order. Hold the finished piece, then lift the
         plates in reverse for a loop. Each ink keeps its original path. */
      var layers = map.g.children, step = Math.min(t / 0.64, (1 - t) / 0.18);
      for (var i = 0; i < layers.length; i++) {
        var layer = layers[i], start = 0.62 * Math.min(i, 10) / Math.max(1, Math.min(layers.length - 1, 10));
        var p = Math.max(0, Math.min(1, (step - start) / 0.38));
        if (p === 1) layer.removeAttribute('opacity');
        else layer.setAttribute('opacity', String(0.18 + 0.82 * p * p * (3 - 2 * p)));
      }
    }
  }

  function reducedMotion() {
    return (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.getAttribute('data-a11y-motion') === 'reduce';
  }

  function wireMotion(map) {
    var clock = map.root.querySelector('.sm-clock'), button = map.root.querySelector('.sm-play');
    var changed = map.store.__smMotion !== map.cfg.motion;
    map.store.__smMotion = map.cfg.motion;
    if (!clock || !button) return;
    var rest = map.cfg.motion === 'glide' ? 0 : 0.75, tick, release;
    function stop() {
      cancelAnimationFrame(tick);
      clearTimeout(release);
      pose(map, rest);
      button.hidden = false;
    }
    function preview() {
      if (clock.__lollyFrameDriven || !map.alive()) return;
      cancelAnimationFrame(tick);
      clearTimeout(release);
      button.hidden = true;
      var start = performance.now();
      tick = requestAnimationFrame(function frame(now) {
        if (!map.alive() || clock.__lollyFrameDriven) return;
        var t = Math.max(0, (now - start) / 6000);
        if (t >= (map.cfg.motion === 'glide' ? 1 : rest)) { stop(); return; }
        pose(map, t);
        tick = requestAnimationFrame(frame);
      });
    }
    map.stopMotion = stop;
    map.playMotion = preview;
    button.style.setProperty('--sm-paper', map.pal.solid);
    button.style.color = map.pal.ink;
    button.hidden = false;
    button.onclick = preview;
    clock.__lollyFrameRender = function (t, clipSec) {
      if (!map.alive()) return;
      cancelAnimationFrame(tick);
      clearTimeout(release);
      pose(map, clipSec > 0 ? Math.max(0, Math.min(t, 1)) : rest);
      release = setTimeout(function check() {
        if (!map.alive()) return;
        if (clock.__lollyFrameDriven) release = setTimeout(check, 200);
        else stop();
      }, 200);
    };
    clock.__lollyFrameRender.stillPose = true;
    if (changed && map.root.closest('#tool-canvas, #tool-content') && !reducedMotion()) preview();
  }

  function draw(map) {
    var cfg = map.cfg, pal = map.pal, frame = map.frame, view = map.view, f = strokeScale(view.k);
    var svg = el('svg', { viewBox: '0 0 ' + frame.canvasW + ' ' + frame.canvasH, preserveAspectRatio: 'xMidYMid meet' });
    var framed = cfg.frame !== 'bleed', inside = svg;
    /* First, so every export format carries the background. */
    if (!cfg.cutWater) el('rect', { x: 0, y: 0, width: frame.canvasW, height: frame.canvasH, fill: framed ? pal.mat : pal.bg }, svg);
    else if (framed) {
      var r = frame.W / 2, x = frame.ox, y = frame.oy;
      var hole = cfg.frame === 'medallion'
        ? 'M' + x + ',' + (y + r) + 'a' + r + ',' + r + ' 0 1 0 ' + frame.W + ',0a' + r + ',' + r + ' 0 1 0 ' + (-frame.W) + ',0Z'
        : 'M' + x + ',' + y + 'h' + frame.W + 'v' + frame.H + 'H' + x + 'Z';
      el('path', { d: 'M0,0H' + frame.canvasW + 'V' + frame.canvasH + 'H0Z' + hole, 'fill-rule': 'evenodd', fill: pal.mat }, svg);
    }
    if (framed) inside = opening(svg, cfg, pal, frame);
    if (pal.grid && !cfg.cutWater) grid(inside, pal, frame);
    map.plate = cfg.motion && cfg.motion !== 'still' ? el('g', { class: 'sm-plate' }, inside) : null;
    var paths;
    try {
      paths = pathsFor(map.sources, frame, view, cfg);
    } catch (e) {
      if (!cfg.cutWater) throw e;
      console.error('[street-map] cutout:', e);
      var problem = 'Could not cut the coastline. Try a different zoom or choose Full map.';
      status(map, problem, true);
      finish(map, problem);
      return;
    }
    var g = el('g', { class: 'sm-map-g' }, map.plate || inside);
    if (paths.land) {
      el('path', { class: 'sm-land', d: paths.land, fill: pal.solid, 'fill-rule': 'nonzero' }, g);
      if (pal.grid && !cfg.landOnly) {
        var id = 'sm-grid-' + (++openings);
        el('path', { d: paths.land }, el('clipPath', { id: id }, el('defs', {}, svg)));
        grid(el('g', { 'clip-path': 'url(#' + id + ')' }, g), pal, frame);
      }
    }

    function fill(kind, colour) { if (paths[kind]) el('path', { d: paths[kind], fill: colour, stroke: 'none', 'fill-rule': 'nonzero' }, g); }
    function stroke(d, colour, width, extra) {
      if (d) el('path', Object.assign({ d: d, fill: 'none', stroke: colour, 'stroke-width': Math.round(width * 1000) / 1000, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, extra), g);
    }

    if (cfg.showParks) fill(GREEN, pal.green);
    /* Rings are filled as drawn on the flat canvas: OpenStreetMap winds them both ways,
       and overlapping tile edges must not cancel out. */
    if (cfg.showWater) fill(WATER, pal.water);
    if (cfg.showBuildings) fill(BUILDING, pal.building);
    if (cfg.showWater) stroke(paths[WATERWAY], pal.waterLine, 1.2 * cfg.waterWeight * f);
    if (cfg.showRail) stroke(paths[RAIL], pal.rail, 1.1 * cfg.majorWeight * f * 0.5);
    /* Roads: one path per tier, thinnest first, so the main roads sit on top. */
    TIER_W.forEach(function (width, tier) { stroke(paths[tier], pal.road, width * (tier <= 2 ? cfg.minorWeight : cfg.majorWeight) * f); });

    /* The route, above the roads and through the same projection. */
    function routePoint(p) { var w = toWorld(p[0], p[1]); var c = project(frame, view, w[0], w[1]); return [c[0] + frame.ox, c[1] + frame.oy]; }
    stroke(cfg.routeLines.map(function (line) {
      return line.map(function (p, i) { var c = routePoint(p); return (i ? 'L' : 'M') + c[0].toFixed(2) + ',' + c[1].toFixed(2); }).join('');
    }).join(''), pal.route, cfg.routeWidth, { class: 'sm-route' });
    function dot(p, r, colour, ring) {
      var c = routePoint(p);
      if (!isFinite(c[0]) || !isFinite(c[1])) return;
      el('circle', Object.assign({ class: 'sm-route-dot', cx: c[0].toFixed(2), cy: c[1].toFixed(2), r: r, fill: colour }, ring ? { stroke: ring, 'stroke-width': cfg.routeWidth } : {}), g);
    }
    cfg.routeDots.forEach(function (p) { dot(p, cfg.routeWidth * 1.1, pal.route); });
    if (cfg.routeLines.length) {
      var lastLine = cfg.routeLines[cfg.routeLines.length - 1];
      dot(cfg.routeLines[0][0], cfg.routeWidth * 1.7, pal.route);
      dot(lastLine[lastLine.length - 1], cfg.routeWidth * 1.7, pal.solid, pal.route);
    }

    if (!cfg.landOnly) drawSurround(map, svg);
    var creditColours = cfg.cutWater ? { ink: pal.ink, edge: pal.mat } : framed ? { ink: pal.muted, edge: pal.mat } : { ink: pal.road, edge: pal.solid };
    if (cfg.showCredit && map.sources.length) credit(svg, frame, creditColours, map.fromTiles ? CREDIT_TILES : CREDIT_OSM);
    if (map.svg) map.svg.replaceWith(svg); else { map.el.textContent = ''; map.el.appendChild(svg); }
    map.svg = svg; map.g = g;
    map.drawn = { k: view.k, x: view.x, y: view.y };
    wireGestures(map, svg);
  }

  /** The credit the map data's licence asks for, inside the picture so every export has it. */
  function credit(svg, frame, colours, words) {
    var size = Math.max(9, Math.round(frame.canvasW / 75)), pad = Math.round(size * 0.9);
    var place = { x: frame.canvasW - pad, y: frame.canvasH - pad, 'text-anchor': 'end', 'font-size': size, class: 'sm-credit' };
    /* An edge in the background colour keeps it readable over the streets. */
    el('text', Object.assign({}, place, { fill: colours.edge, stroke: colours.edge, 'stroke-width': Math.round(size * 0.7), 'stroke-linejoin': 'round', 'aria-hidden': 'true' }), svg).textContent = words;
    el('text', Object.assign({}, place, { fill: colours.ink }), svg).textContent = words;
  }

  /* ── Frames, title, compass and scale bar ───────────────────────────────────── */

  var FONT_BRAND = 'var(--font-brand, ui-sans-serif, -apple-system, sans-serif)';
  var FONT_MONO = 'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)';
  var openings = 0; /* clip ids must differ between maps on one page */

  /** The group a framed map is drawn in, cut to the frame's shape. */
  function opening(svg, cfg, pal, frame) {
    var id = 'sm-clip-' + (++openings), box = { x: frame.ox, y: frame.oy, width: frame.W, height: frame.H };
    var clip = el('clipPath', { id: id }, el('defs', {}, svg));
    if (cfg.frame === 'medallion') el('circle', { cx: frame.ox + frame.W / 2, cy: frame.oy + frame.H / 2, r: frame.W / 2 }, clip);
    else el('rect', box, clip);
    var g = el('g', { class: 'sm-frame-clip', 'clip-path': 'url(#' + id + ')' }, svg);
    if (!cfg.cutWater) el('rect', Object.assign({ fill: cfg.transparentBg ? 'transparent' : (pal.bg === 'transparent' ? pal.solid : pal.bg) }, box), g);
    return g;
  }

  /** A drafting grid that stays still while the map moves. */
  function grid(parent, pal, frame) {
    var g = el('g', { class: 'sm-grid', opacity: 0.55, stroke: pal.grid, 'stroke-width': 0.75 }, parent), at;
    var x1 = frame.ox + frame.W, y1 = frame.oy + frame.H;
    for (at = frame.ox; at <= x1 + 1; at += 45) el('line', { x1: at, y1: frame.oy, x2: at, y2: y1 }, g);
    for (at = frame.oy; at <= y1 + 1; at += 45) el('line', { x1: frame.ox, y1: at, x2: x1, y2: at }, g);
  }

  function formatCoords(lonlat) {
    var lon = lonlat[0], lat = lonlat[1];
    if (!isFinite(lon) || !isFinite(lat)) return '';
    return Math.abs(lat).toFixed(4) + '\u00b0 ' + (lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(lon).toFixed(4) + '\u00b0 ' + (lon >= 0 ? 'E' : 'W');
  }

  /** The round distance whose bar is nearest 110 px, from a street corner to a continent. */
  function niceScale(metresPerPx) {
    var best = 0, gap = Infinity;
    for (var unit = 1; unit <= 1e6; unit *= 10) [1, 2, 2.5, 5].forEach(function (step) {
      var metres = step * unit, off = Math.abs(metres / metresPerPx - 110);
      if (metres % 1 === 0 && off < gap) { gap = off; best = metres; }
    });
    return { metres: best, px: best / metresPerPx, label: best >= 1000 ? best / 1000 + ' km' : best + ' m' };
  }

  /** Any city or title can be typed, so a long one is set smaller instead of cut off. */
  function words(parent, text, at, size, room) {
    text = text.toUpperCase();
    var spacing = parseFloat(at['letter-spacing']) || 0, wide = at['font-family'] === FONT_MONO ? 0.61 : 0.7;
    var fit = Math.min(size, Math.floor(room / (Math.max(1, Array.from(text).length) * (wide + spacing)) * 10) / 10);
    el('text', Object.assign({ 'font-size': fit }, at), parent).textContent = text;
  }

  /** Everything printed over or around the map. */
  function drawSurround(map, svg) {
    var cfg = map.cfg, pal = map.pal, frame = map.frame, place = map.place, W = frame.canvasW, H = frame.canvasH;
    var x0 = frame.ox, y0 = frame.oy, x1 = x0 + frame.W, y1 = y0 + frame.H, framed = cfg.frame !== 'bleed';
    var coords = formatCoords([place.lon, place.lat]);
    var title = framed || cfg.showTitle ? cfg.heading || (place.point ? coords : place.name) : '';
    var sub = cfg.subheading || (framed || cfg.showCoordinates ? coords : '');
    if (sub === title) sub = '';
    var g = el('g', { class: 'sm-chrome' }, svg);
    function box(x, y, w, h, attrs) { el('rect', Object.assign({ x: x, y: y, width: w, height: h }, attrs), g); }
    function line(ax, ay, bx, by, colour, width) { el('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: colour, 'stroke-width': width }, g); }

    /* A title over a short rule and a second line, in the middle of the canvas. */
    function caption(y, rule) {
      words(g, title, { class: 'sm-title', x: W / 2, y: y, 'text-anchor': 'middle', fill: pal.ink, 'font-family': FONT_BRAND, 'font-weight': 700, 'letter-spacing': '0.2em' }, 36, W - 112);
      line(W / 2 - rule, y + (rule === 42 ? 20 : 18), W / 2 + rule, y + (rule === 42 ? 20 : 18), pal.rule, 1.5);
      if (sub) words(g, sub, { class: 'sm-subtitle', x: W / 2, y: y + (rule === 42 ? 46 : 44), 'text-anchor': 'middle', fill: pal.muted, 'font-family': FONT_MONO, 'letter-spacing': '0.12em' }, 14, W - 112);
    }

    if (cfg.frame === 'matted') {
      box(x0, y0, frame.W, frame.H, { fill: 'none', stroke: pal.ink, 'stroke-width': 1.25 });
      box(x0 - 10, y0 - 10, frame.W + 20, frame.H + 20, { fill: 'none', stroke: pal.rule, 'stroke-width': 1 });
      caption(y1 + 68, 42);
    } else if (cfg.frame === 'poster') {
      var bandH = H - y1 - 36, both = cfg.showCoordinates && cfg.subheading, start = { x: x0 + 28, 'text-anchor': 'start', fill: pal.bandInk };
      box(x0, y1, frame.W, bandH, { fill: pal.band });
      box(x0, y0, frame.W, frame.H + bandH, { fill: 'none', stroke: pal.band, 'stroke-width': 2 });
      words(g, title, Object.assign({ class: 'sm-title', y: y1 + 56, 'font-family': FONT_BRAND, 'font-weight': 800, 'letter-spacing': '0.12em' }, start), 40, frame.W - 56);
      if (sub) words(g, sub, Object.assign({ class: 'sm-subtitle', y: y1 + 88, opacity: 0.8, 'font-family': FONT_MONO, 'letter-spacing': '0.1em' }, start), 14, frame.W - (both ? 296 : 56));
      if (both) words(g, coords, { class: 'sm-coords', x: x1 - 28, y: y1 + 88, 'text-anchor': 'end', fill: pal.bandInk, opacity: 0.72, 'font-family': FONT_MONO, 'letter-spacing': '0.08em' }, 12, 220);
      /* Registration ticks on the drafting themes. */
      if (pal.grid) [x0, x1].forEach(function (x) { line(x - 14, y0, x + 14, y0, pal.rule, 1); line(x, y0 - 14, x, y0 + 14, pal.rule, 1); });
    } else if (cfg.frame === 'medallion') {
      var r = frame.W / 2, cx = x0 + r, cy = y0 + r;
      el('circle', { cx: cx, cy: cy, r: r, fill: 'none', stroke: pal.ink, 'stroke-width': 2 }, g);
      el('circle', { cx: cx, cy: cy, r: r + 12, fill: 'none', stroke: pal.rule, 'stroke-width': 1 }, g);
      [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(function (d) { line(cx + d[0] * (r + 4), cy + d[1] * (r + 4), cx + d[0] * (r + 18), cy + d[1] * (r + 18), pal.ink, 1.25); });
      caption(cy + r + 74, 36);
    } else if (cfg.showTitle || cfg.showCoordinates) {
      var tall = title && sub, h = tall ? 82 : 52, y = H - h - 24, w = Math.min(460, W - 48);
      box(24, y, w, h, { rx: 6, fill: pal.solid, opacity: 0.9, stroke: pal.rule, 'stroke-width': 1 });
      if (title) words(g, title, { class: 'sm-title', x: 42, y: y + (sub ? 36 : 33), 'text-anchor': 'start', fill: pal.ink, 'font-family': FONT_BRAND, 'font-weight': 700, 'letter-spacing': '0.1em' }, 24, w - 36);
      if (sub) words(g, sub, { class: 'sm-subtitle', x: 42, y: y + (title ? 62 : 31), 'text-anchor': 'start', fill: pal.muted, 'font-family': FONT_MONO, 'letter-spacing': '0.08em' }, 12, w - 36);
    }

    if (cfg.showCompass) {
      var round = cfg.frame === 'medallion';
      var c = el('g', { class: 'sm-compass', transform: 'translate(' + (round ? W - 82 : x1 - 46) + ',' + (round ? 82 : y0 + 46) + ')' }, g);
      el('circle', { cx: 0, cy: 0, r: 26, fill: pal.solid, opacity: 0.88, stroke: pal.rule, 'stroke-width': 1 }, c);
      el('polygon', { points: '0,-15 5,4 0,0', fill: pal.ink }, c);
      el('polygon', { points: '0,-15 -5,4 0,0', fill: pal.muted, opacity: 0.6 }, c);
      el('polygon', { points: '0,15 4,2 0,0 -4,2', fill: pal.rule }, c);
      el('text', { x: 0, y: -18, 'text-anchor': 'middle', fill: pal.ink, 'font-family': FONT_MONO, 'font-size': 9, 'font-weight': 700 }, c).textContent = 'N';
    }
    map.scaleBar = cfg.showScale ? el('g', { class: 'sm-scale' }, g) : null;
    drawScale(map);
  }

  /** The scale bar, true at the middle of the view. It follows a gesture as it happens. */
  function drawScale(map, camera) {
    var g = map.scaleBar, pal = map.pal, frame = map.frame, view = camera || map.view;
    if (!g) return;
    var box = viewBox(frame, view, 0), tilt = Math.PI * (1 - (box[1] + box[3]));
    var bar = niceScale(EQUATOR_M / Math.cosh(tilt) / (frame.size * view.k)), w = Math.round(bar.px);
    var round = map.cfg.frame === 'medallion', strip = map.cfg.frame === 'bleed' && (map.cfg.showTitle || map.cfg.showCoordinates);
    var x = round ? 56 : frame.ox + 20, y = round ? frame.canvasH - 48 : frame.oy + frame.H - (strip ? 126 : 28);
    g.textContent = '';
    el('rect', { x: x - 8, y: y - 20, width: w + 22 + bar.label.length * 7, height: 30, rx: 4, fill: pal.solid, opacity: 0.85 }, g);
    el('rect', { x: x, y: y - 3, width: w / 2, height: 5, fill: pal.ink }, g);
    el('rect', { x: x + w / 2, y: y - 3, width: w / 2, height: 5, fill: pal.solid, stroke: pal.ink, 'stroke-width': 1 }, g);
    [x, x + w].forEach(function (at) { el('line', { x1: at, y1: y - 7, x2: at, y2: y + 2, stroke: pal.ink, 'stroke-width': 1 }, g); });
    el('text', { x: x + w + 7, y: y + 2, 'text-anchor': 'start', fill: pal.ink, 'font-family': FONT_MONO, 'font-size': 11, 'font-weight': 600 }, g).textContent = bar.label;
  }

  /* ── Pan and zoom ───────────────────────────────────────────────────────────── */

  function setView(map, next) {
    if (map.stopMotion) map.stopMotion();
    var k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next.k));
    map.view = { k: k, x: next.x, y: next.y };
    map.store.__smView = map.view;
    /* While a gesture runs, the finished drawing is moved. It is drawn again for the new
       view once the gesture rests, or sooner if the drawing no longer fills the opening. */
    var from = map.drawn, r = k / from.k, x = next.x - from.x * r, y = next.y - from.y * r, m = map.frame.W * 0.1;
    map.g.setAttribute('transform', 'translate(' + (x + map.frame.ox * (1 - r)) + ',' + (y + map.frame.oy * (1 - r)) + ') scale(' + r + ')');
    drawScale(map);
    var bare = x - m * r > 0 || y - m * r > 0 || x + (map.frame.W + m) * r < map.frame.W || y + (map.frame.H + m) * r < map.frame.H;
    clearTimeout(map.redraw);
    if (bare && !map.soon) map.soon = setTimeout(function () { map.soon = 0; refresh(map, true); }, 60);
    map.redraw = setTimeout(function () { refresh(map); }, 220);
    clearTimeout(map.store.__smViewTimer);
    map.store.__smViewTimer = setTimeout(function () { saveView(map); }, 600);
  }
  function zoomAt(map, factor, px, py) {
    var k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, map.view.k * factor)), r = k / map.view.k;
    setView(map, { k: k, x: px - (px - map.view.x) * r, y: py - (py - map.view.y) * r });
  }
  /** Keep the framing in the `view` input, so it survives a reload and travels in a link. */
  function saveView(map) {
    if (!map.alive()) return;
    map.store.__smViewTimer = 0;
    var text = encodeView(map.view, map.frame);
    if (text === map.store.__smViewSaved) return;
    map.store.__smViewSaved = text;
    commit(map, 'view', text);
  }
  function commit(map, id, value) {
    if (map.commit) { map.commit(id, value); return; }
    var input = document.querySelector('[data-input-id="' + id + '"]');
    if (input && input.value !== value) { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); }
  }

  function wireGestures(map, svg) {
    var fingers = map.fingers;
    function at(e) {
      var box = map.el.getBoundingClientRect(), f = map.frame;
      return [(e.clientX - box.left) / box.width * f.canvasW - f.ox, (e.clientY - box.top) / box.height * f.canvasH - f.oy];
    }
    svg.addEventListener('wheel', function (e) {
      e.preventDefault(); e.stopPropagation();
      var p = at(e);
      zoomAt(map, Math.pow(2, -e.deltaY * (e.deltaMode === 1 ? 0.05 : e.deltaMode ? 1 : 0.002) * (e.ctrlKey ? 10 : 1)), p[0], p[1]);
    }, { passive: false });
    svg.addEventListener('dblclick', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (map.press && map.press.touch) return; /* counted as two taps below */
      var p = at(e); zoomAt(map, e.shiftKey ? 0.5 : 2, p[0], p[1]);
    });
    svg.addEventListener('pointerdown', function (e) {
      if (e.button || fingers.size > 1) return;
      if (map.stopMotion) map.stopMotion();
      e.stopPropagation();
      cancelAnimationFrame(map.glide);
      if (!fingers.size) map.dragged = false;
      map.press = fingers.size ? null : { x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
      if (!fingers.size) map.hold = map.el; /* the svg is replaced by a redraw, its parent is not */
      fingers.set(e.pointerId, at(e));
      try { map.hold.setPointerCapture(e.pointerId); } catch (err) { /* the pointer has already gone */ }
    });
    if (map.wired) return;
    map.wired = true;
    /* The canvas can be shown at another size at any time, and entering it is the moment
       the buttons are about to be used. */
    map.root.addEventListener('pointerenter', function () { fitHelp(map); });
    /* A click opens the setting behind the map. A drag is not a click, and a finger is
       here to explore: opening a text field would bring the keyboard up over the map. */
    map.el.addEventListener('click', function (e) {
      if (map.dragged || (map.press && map.press.touch)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    map.el.addEventListener('pointerup', function (e) {
      var last = map.tap, now = { x: e.clientX, y: e.clientY, at: e.timeStamp };
      map.tap = map.press && map.press.touch && !map.dragged ? now : null;
      if (!map.tap || !last || now.at - last.at > 320 || Math.hypot(now.x - last.x, now.y - last.y) > 40) return;
      var p = at(e);
      map.tap = null;
      zoomAt(map, 2, p[0], p[1]);
    });
    map.el.addEventListener('pointermove', function (e) {
      if (!fingers.has(e.pointerId)) return;
      e.preventDefault(); e.stopPropagation();
      if (!map.press || Math.hypot(e.clientX - map.press.x, e.clientY - map.press.y) > 6) map.dragged = true;
      else if (!map.dragged && fingers.size === 1) return; /* a tap is never quite still */
      var before = Array.from(fingers.values()), old = middle(before);
      fingers.set(e.pointerId, at(e));
      var after = Array.from(fingers.values()), now = middle(after);
      var r = before.length > 1 ? spread(after) / Math.max(1, spread(before)) : 1;
      var k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, map.view.k * r)); r = k / map.view.k;
      setView(map, { k: k, x: now[0] - (old[0] - map.view.x) * r, y: now[1] - (old[1] - map.view.y) * r });
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (type) {
      map.el.addEventListener(type, function (e) { fingers.delete(e.pointerId); });
    });
  }
  function middle(p) { return p.length > 1 ? [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] : p[0]; }
  function spread(p) { return Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); }

  /** Move or zoom in a short glide, so the eye can follow. Another press or a finger
   *  takes over from where the glide has got to. */
  function glide(map, k, dx, dy) {
    cancelAnimationFrame(map.glide);
    var from = map.view, W = map.frame.W, H = map.frame.H, t0 = 0;
    k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, k));
    if (reducedMotion()) { at(1); return; }
    function at(p) {
      var zoom = from.k * Math.pow(k / from.k, p), r = zoom / from.k;
      setView(map, { k: zoom, x: W / 2 - (W / 2 - from.x) * r - dx * W * p, y: H / 2 - (H / 2 - from.y) * r - dy * H * p });
    }
    map.glide = requestAnimationFrame(function step(now) {
      t0 = t0 || now;
      var p = Math.min(1, (now - t0) / 200);
      if (!map.alive()) return;
      at(1 - (1 - p) * (1 - p));
      if (p < 1) map.glide = requestAnimationFrame(step);
    });
  }

  function reset(map) { cancelAnimationFrame(map.glide); setView(map, { k: 1, x: 0, y: 0 }); }

  /** The app draws the buttons beside the canvas, full size on a phone. Where it cannot,
   *  the ones in the template do the job. */
  function wireButtons(map) {
    var canvas = map.root.closest('[data-lolly-canvas]'), offer = canvas && canvas.__lollyViewControls;
    map.root.classList.toggle('sm-shell-controls', !!offer && offer({
      playMotion: map.root.querySelector('.sm-clock') ? function () { if (map.playMotion) map.playMotion(); } : undefined,
      zoom: function (factor) { if (map.svg) glide(map, map.view.k * factor, 0, 0); },
      pan: function (x, y) { if (map.svg) glide(map, map.view.k, x, y); },
      reset: function () { if (map.svg) reset(map); },
      goTo: function (lat, lon) { commit(map, 'city', lat + ', ' + lon); },
    }));
    function on(id, run) {
      var button = map.root.querySelector(id);
      if (button) button.onclick = function (e) { e.preventDefault(); if (map.svg) run(); };
    }
    on('#sm-zi', function () { glide(map, map.view.k * 1.5, 0, 0); });
    on('#sm-zo', function () { glide(map, map.view.k / 1.5, 0, 0); });
    on('#sm-zr', function () { reset(map); });
  }

  /** The view that frames the whole route. */
  function fitRoute(cfg, frame) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, still = { k: 1, x: 0, y: 0 };
    cfg.routeDots.concat.apply(cfg.routeDots, cfg.routeLines).forEach(function (ll) {
      var w = toWorld(ll[0], ll[1]), p = project(frame, still, w[0], w[1]);
      if (!isFinite(p[0]) || !isFinite(p[1])) return;
      x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
    });
    if (!isFinite(x0) || !isFinite(y0)) return null;
    /* One point has no size; 1px keeps the zoom finite and its limit does the rest. */
    var k = 0.85 * Math.min(frame.W / Math.max(x1 - x0, 1), frame.H / Math.max(y1 - y0, 1));
    k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, k));
    return { k: k, x: frame.W / 2 - k * (x0 + x1) / 2, y: frame.H / 2 - k * (y0 + y1) / 2 };
  }

  /* ── Messages and suggestions, never part of an export ──────────────────────── */

  /** The app shrinks the canvas to fit a small screen. The help and the zoom buttons are
   *  scaled back up, so they can be read and tapped. */
  function fitHelp(map) {
    var width = map.el.clientWidth, shown = map.el.getBoundingClientRect().width;
    if (!width || !shown) return;
    var scale = Math.max(1, Math.min(6, width / shown)), style = map.root.style;
    style.setProperty('--sm-ui', String(Math.round(scale * 100) / 100));
    style.setProperty('--sm-help-w', Math.round(Math.min(420, width / scale - 16)) + 'px');
    style.setProperty('--sm-help-h', Math.round(map.el.clientHeight / scale - 16) + 'px');
  }
  function panel(map, name) {
    fitHelp(map);
    var node = map.root.querySelector('.' + name);
    if (!node) {
      node = document.createElement('div');
      node.className = name;
      var help = map.root.querySelector('.sm-help');
      if (!help) {
        help = document.createElement('div');
        help.className = 'sm-help';
        help.setAttribute('data-export-hide', '');
        /* A press on the canvas opens the setting behind it. This one is only for the help. */
        ['pointerdown', 'pointerup', 'click'].forEach(function (type) { help.addEventListener(type, function (e) { e.stopPropagation(); }); });
        map.root.appendChild(help);
      }
      if (name === 'sm-status') { node.setAttribute('role', 'status'); help.prepend(node); } else help.append(node);
    }
    return node;
  }
  function status(map, text, retry) {
    var node = panel(map, 'sm-status');
    node.textContent = text || '';
    if (!retry) return;
    var button = document.createElement('button');
    button.type = 'button'; button.textContent = 'Try again';
    button.onclick = function () { refresh(map); };
    node.appendChild(button);
  }
  /** Places to pick from, as buttons that fill in the City field. */
  function suggest(map, title, places) {
    var node = panel(map, 'sm-suggest');
    node.textContent = '';
    if (!map.commit || !title) return;
    var heading = document.createElement('p');
    heading.textContent = title;
    node.appendChild(heading);
    places.forEach(function (place) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = placeLabel(place);
      button.onclick = function () { commit(map, 'city', placeValue(place, matchPlaces(placesNow || [], place.name).length > 1)); };
      node.appendChild(button);
    });
  }

  /* ── Putting it together ────────────────────────────────────────────────────── */

  function finish(map, problem) {
    if (map.settled) return;
    map.settled = true;
    if (map.svg && !problem) wireMotion(map);
    delete window.__toolHasReadySignal;
    document.dispatchEvent(problem
      ? new CustomEvent('tool:failed', { detail: { message: problem } })
      : new CustomEvent('tool:ready'));
  }

  /** Draw the current view with what is in memory, and load the rest. `passing` is a
   *  redraw in the middle of a gesture, which downloads nothing. */
  function refresh(map, passing) {
    if (!map.alive()) return;
    if (!passing) clearTimeout(map.redraw);
    clearTimeout(map.soon); map.soon = 0;
    var cfg = map.cfg, place = map.place, run = map.run = (map.run || 0) + 1;
    var extras = cfg.showBuildings || cfg.showParks || cfg.showRail;
    var own = place.starter ? packs[place.key] : null;
    if (place.starter && !own) {
      loadStarter(place).catch(function () { packs[place.key] = []; }).then(function () { if (map.run === run) refresh(map); });
      return;
    }
    if (own && own.length && !extras && starterCovers(map.frame, map.view, place.lat)) {
      map.sources = [{ shapes: own }]; map.fromTiles = false;
      status(map, ''); draw(map); finish(map);
      return;
    }

    var need = tilesFor(map.frame, map.view), failed = 0;
    function gather() {
      return need.filter(function (t) { return tiles.has(t.key); }).map(function (t) { return { shapes: tiles.get(t.key), shift: t.shift }; });
    }
    function show(done) {
      var have = gather();
      /* Until the first tile is here, whatever was on the canvas stays there. */
      if (done || (have.length && (!map.svg || have.length * 2 >= need.length))) {
        var missing = have.length < need.length;
        map.sources = missing && own && own.length ? [{ shapes: own }].concat(have) : have;
        map.fromTiles = have.length > 0;
        if (map.sources.length || map.svg) draw(map);
      }
    }
    var missing = need.filter(function (t) { return !tiles.has(t.key); });
    if (!missing.length) { status(map, ''); show(true); finish(map); return; }

    show(false);
    if (passing) return;
    function current() { return map.run === run && map.alive(); }
    var name = place.name, left = missing.length, timer = 0;
    var notice = setTimeout(function () { if (current()) status(map, 'Loading the map of ' + name + '…'); }, 250);
    missing.forEach(function (t) {
      loadTile(t.z, t.x, t.y, current).catch(function (e) {
        if (current() && !failed++) console.error('[street-map] ' + t.key + ':', e);
      }).then(function () {
        left--;
        if (!current()) { clearTimeout(notice); return; }
        if (left) { timer = timer || setTimeout(function () { timer = 0; if (current()) show(false); }, 150); return; }
        clearTimeout(timer); clearTimeout(notice);
        show(true);
        if (!failed) { status(map, ''); finish(map); return; }
        var offline = navigator.onLine === false;
        status(map, offline
          ? 'You are offline, and this part of ' + name + ' is not saved on this device yet.'
          : 'Part of the map of ' + name + ' could not be downloaded.', true);
        if (!map.svg) map.el.textContent = '';
        finish(map, offline ? 'The map of ' + name + ' needs a connection the first time.' : 'The map of ' + name + ' could not be downloaded.');
      });
    });
  }

  function start(map, place) {
    var store = map.store, cfg = map.cfg;
    map.place = place;
    map.frame = frameFor(place, map.el.clientWidth || 900, map.el.clientHeight || 900, cfg.frame);
    var moved = store.__smPlace !== undefined && store.__smPlace !== place.key;
    store.__smPlace = place.key;
    /* The live framing wins while it is still to be saved, or while `view` is what this map
       last saved. A `view` from anywhere else (undo, a template, a cleared field) wins. */
    var live = store.__smView && (map.pending || (cfg.view && cfg.view === store.__smViewSaved)) ? store.__smView : null;
    if (!live) { store.__smView = null; store.__smViewSaved = cfg.view; }
    map.view = live || decodeView(cfg.view, map.frame) || (cfg.routeFit && fitRoute(cfg, map.frame)) || { k: 1, x: 0, y: 0 };
    if (moved && cfg.view) {
      /* Another city keeps the zoom and starts at its own centre. */
      map.view = { k: map.view.k, x: map.frame.W / 2 * (1 - map.view.k), y: map.frame.H / 2 * (1 - map.view.k) };
      store.__smView = map.view;
      map.pending = true;
    }
    if (map.pending) {
      clearTimeout(store.__smViewTimer);
      store.__smViewTimer = setTimeout(function () { saveView(map); }, 600);
    }
    store.__smLast = place;
    wireButtons(map);
    fitHelp(map);
    refresh(map);
  }

  /** Find the place the City field names. Exact names only: half a name is still being typed. */
  function locate(map) {
    var text = map.cfg.city.trim(), known = starterFor(text) || parseCoordinates(text);
    if (text && known) { suggest(map); start(map, known); return; }
    function resolved(places) {
      if (!map.alive()) return;
      var hits = matchPlaces(places, text), last = map.store.__smLast || starterFor('nuremberg');
      if (hits.length) {
        suggest(map, hits.length > 1 && !/,/.test(text) ? 'Showing ' + placeLabel(hits[0]) + '. Other places with this name:' : '', hits.slice(1, 6));
        /* A name can be a step on the way to a longer one, so a download waits for a pause. */
        var wait = map.commit && map.store.__smPlace !== undefined && map.store.__smPlace !== hits[0].key ? 600 : 0;
        if (!wait) { start(map, hits[0]); return; }
        start(map, last);
        setTimeout(function () { if (map.alive()) start(map, hits[0]); }, wait);
        return;
      }
      /* An export must not hand over another city's map under this name. */
      if (text) finish(map, 'No city called “' + text + '” was found. Try the city with its country, or coordinates such as 48.8584, 2.2945.');
      var options = suggestPlaces(places, text, 8);
      suggest(map, !text ? 'Pick a city, or type any name' : options.length ? 'Did you mean' : 'No city called “' + text + '” was found. Coordinates such as 48.8584, 2.2945 work too.', options);
      start(map, last);
    }
    if (placesNow) resolved(placesNow);
    else loadPlaces().then(resolved, function (e) {
      console.error('[street-map] city list:', e);
      if (!map.alive()) return;
      status(map, 'The city list could not be loaded.');
      finish(map, 'The city list could not be loaded.');
    });
  }

  function mount(root, cfg) {
    var mapEl = root.querySelector('.sm-map-wrap');
    if (!mapEl) return;
    /* State that outlives one render sits on the canvas element, so several maps on one
       page keep their own framing. */
    var canvas = root.closest('[data-lolly-canvas]'), store = canvas || window;
    var epoch = store.__smEpoch = (store.__smEpoch || 0) + 1;
    var pal = Object.assign({}, PALETTES[cfg.theme] || PALETTES.light, cfg.brand);
    /* The colour behind labels: a transparent map has none of its own, so the theme's is used. */
    pal.solid = cfg.background && !/^(transparent|none)$/i.test(cfg.background) ? cfg.background : pal.bg;
    if (cfg.brand) {
      root.style.setProperty('--sm-bg', cfg.transparentBg ? 'transparent' : (cfg.frame === 'bleed' ? pal.bg : pal.mat));
      root.style.setProperty('--sm-ink', pal.ink);
    } else if (cfg.transparentBg) {
      root.style.setProperty('--sm-bg', 'transparent');
    } else {
      root.style.removeProperty('--sm-bg');
    }
    if (cfg.cutWater) root.style.setProperty('--sm-bg', 'transparent');
    if (cfg.roadColor) pal.road = cfg.roadColor;
    if (cfg.waterColor) pal.water = pal.waterLine = cfg.waterColor;
    if (cfg.background) pal.bg = cfg.background;
    if (cfg.transparentBg) {
      pal.bg = 'transparent';
      pal.mat = 'transparent';
    }
    if (cfg.routeColor) pal.route = cfg.routeColor;
    if (cfg.buildingColor) pal.building = cfg.buildingColor;
    if (cfg.parkColor) pal.green = cfg.parkColor;
    if (cfg.railColor) pal.rail = cfg.railColor;
    var pending = !!store.__smViewTimer; /* a framing the last render had yet to save */
    clearTimeout(store.__smViewTimer);
    store.__smViewTimer = 0;
    var map = {
      root: root, el: mapEl, cfg: cfg, pal: pal, store: store, commit: canvas && canvas.__lollyCommit,
      pending: pending, fingers: new Map(), sources: [], svg: null,
      alive: function () { return store.__smEpoch === epoch && document.contains(mapEl); },
    };
    /* A render waits for the map: see waitForQuiescence in the web app. */
    window.__toolHasReadySignal = true;
    locate(map);
  }

  window.__smMap = {
    mount: mount,
    /* The parts with an answer to check, for tests/street-map.test.ts. */
    parts: {
      REGIONS: REGIONS, regionTiles: regionTiles, cutLand: cutLand,
      STARTERS: STARTERS, PALETTES: PALETTES, parsePlaces: parsePlaces, matchPlaces: matchPlaces, suggestPlaces: suggestPlaces,
      parseCoordinates: parseCoordinates, decodePack: decodePack, decodeTile: decodeTile, toWorld: toWorld, frameFor: frameFor,
      project: project, tilesFor: tilesFor, starterCovers: starterCovers, encodeView: encodeView, decodeView: decodeView, fitRoute: fitRoute,
      formatCoords: formatCoords, niceScale: niceScale,
    },
  };
})();
