// SPDX-License-Identifier: MPL-2.0
/** A small vector tile writer (Mapbox Vector Tile 2.1), so map tests need no network. */

export interface TileFeature {
  /** 1 point, 2 line, 3 polygon. */
  type: 1 | 2 | 3;
  tags: Record<string, string | number>;
  /** Tile units, 0 to the layer's extent. A polygon ring is closed by the writer. */
  lines: number[][][];
}

const varint = (value: number): number[] => {
  const out: number[] = [];
  let n = value;
  while (n > 127) { out.push((n % 128) | 128); n = Math.floor(n / 128); }
  return [...out, n];
};
const zigzag = (n: number): number => (n >= 0 ? n * 2 : -n * 2 - 1);
const field = (id: number, body: readonly number[]): number[] => [...varint(id * 8 + 2), ...varint(body.length), ...body];
const number = (id: number, value: number): number[] => [...varint(id * 8), ...varint(value)];
const text = (id: number, value: string): number[] => field(id, [...new TextEncoder().encode(value)]);

export function encodeTile(layers: Record<string, readonly TileFeature[]>, extent = 4096): Uint8Array {
  const out: number[] = [];
  for (const [name, features] of Object.entries(layers)) {
    const keys: string[] = [], values: Array<string | number> = [];
    const indexOf = <T>(list: T[], item: T): number => { const at = list.indexOf(item); return at >= 0 ? at : list.push(item) - 1; };
    const body = features.flatMap(({ type, tags, lines }) => {
      let x = 0, y = 0;
      const step = (p: number[]): number[] => { const d = [zigzag(p[0]! - x), zigzag(p[1]! - y)]; [x, y] = p as [number, number]; return d; };
      const geometry = lines.flatMap((line) => [9, ...step(line[0]!), (line.length - 1) * 8 + 2, ...line.slice(1).flatMap(step), ...(type === 3 ? [15] : [])]);
      const pairs = Object.entries(tags).flatMap(([key, value]) => [indexOf(keys, key), indexOf(values, value)]);
      return field(2, [...field(2, pairs.flatMap(varint)), ...number(3, type), ...field(4, geometry.flatMap(varint))]);
    });
    out.push(...field(3, [...number(15, 2), ...text(1, name), ...body, ...keys.flatMap((key) => text(3, key)),
      ...values.flatMap((value) => field(4, typeof value === 'string' ? text(1, value) : number(4, value))), ...number(5, extent)]));
  }
  return Uint8Array.from(out);
}
