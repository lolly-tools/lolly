// SPDX-License-Identifier: MPL-2.0
/**
 * The packed form of a Street Map starter city, read by the tool's lib/map.js.
 *
 * A pack is one run of variable-length integers. Each shape is its kind, its number of
 * points, then each point as a step from the one before, starting at the city's centre.
 * Coordinates are Web Mercator, on a grid of 2^27 steps around the world: about 0.3 m
 * at the equator and finer away from it, which is under half a pixel at the default view.
 */

export type PackCoord = [number, number];
export interface PackFeature {
  properties: { k: string; w?: number };
  geometry: { type: 'LineString'; coordinates: PackCoord[] } | { type: 'Polygon'; coordinates: PackCoord[][] };
}

/** Steps around the world. lib/map.js holds the same number. */
export const PACK_GRID = 2 ** 27;

/** Shape kinds, shared with lib/map.js: 0 to 5 are road tiers, thinnest first. */
export const PACK_KIND = { water: 6, waterway: 7 } as const;

/** Longitude and latitude as fractions of the Web Mercator world, 0 to 1 from the north-west. */
export function toWorld([lon, lat]: PackCoord): PackCoord {
  const sin = Math.sin((lat * Math.PI) / 180);
  return [lon / 360 + 0.5, 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)];
}

function pushUint(out: number[], n: number): void {
  while (n > 127) { out.push((n % 128) | 128); n = Math.floor(n / 128); }
  out.push(n);
}

function pushInt(out: number[], value: number): void {
  pushUint(out, value >= 0 ? value * 2 : -value * 2 - 1);
}

export type TileShape = { kind: number; lines: Float64Array[] };

/** A length-prefixed pack relative to the tile's top left. Keep only geometry
 *  used by the renderer, on the original 4096-step grid. An empty tile still
 *  has a length, so offshore water never triggers another request. */
export function appendTile(out: number[], shapes: TileShape[], z: number, x: number, y: number): void {
  const block: number[] = [];
  const scale = 2 ** z * 4096;
  for (const { kind, lines } of shapes) {
    for (const line of lines) {
      pushInt(block, kind);
      pushInt(block, line.length / 2);
      let px = x * 4096, py = y * 4096;
      for (let i = 0; i < line.length; i += 2) {
        const nx = Math.round(line[i]! * scale), ny = Math.round(line[i + 1]! * scale);
        pushInt(block, nx - px);
        pushInt(block, ny - py);
        px = nx;
        py = ny;
      }
    }
  }
  pushUint(out, block.length);
  for (const byte of block) out.push(byte);
}

export function packFeatures(features: readonly PackFeature[], center: PackCoord): Uint8Array {
  const [cx, cy] = toWorld(center);
  const out: number[] = [];
  for (const { properties, geometry } of features) {
    const kind = properties.k === 'road' ? properties.w ?? 2 : properties.k === 'water' ? PACK_KIND.water : PACK_KIND.waterway;
    for (const line of geometry.type === 'Polygon' ? geometry.coordinates : [geometry.coordinates]) {
      const points: PackCoord[] = [];
      for (const coord of line) {
        const [x, y] = toWorld(coord);
        const point: PackCoord = [Math.round((x - cx) * PACK_GRID), Math.round((y - cy) * PACK_GRID)];
        const last = points.at(-1);
        if (!last || last[0] !== point[0] || last[1] !== point[1]) points.push(point);
      }
      if (points.length < 2) continue;
      pushInt(out, kind);
      pushInt(out, points.length);
      let x = 0, y = 0;
      for (const point of points) { pushInt(out, point[0] - x); pushInt(out, point[1] - y); [x, y] = point; }
    }
  }
  return Uint8Array.from(out);
}
