// SPDX-License-Identifier: MPL-2.0
/**
 * The city list Street Map searches on the device, read by the tool's lib/map.js.
 *
 * One place per line, the largest first, as tab-separated fields: name, region, country
 * code, longitude, latitude, population in thousands, other names (split by "|").
 * The hand-picked cities come first because their centres are better: a saved map
 * depends on them.
 */

/** A row of the Time Zone tool's data/cities.json. */
export type CatalogCity = [name: string, ascii: string, country: string, region: string, zone: string, lon: number, lat: number, population: number];

export interface PickedCity {
  key: string;
  label: string;
  country: string;
  region?: string;
  center: [number, number];
  names: readonly string[];
}

const clean = (text: string | undefined): string => (text ?? '').replace(/[\t\n|]+/g, ' ').trim();
const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Close enough to be the same city: about 40 km. */
const near = (a: readonly [number, number], b: readonly [number, number]): boolean =>
  Math.abs(a[1] - b[1]) < 0.4 && Math.abs(a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180) < 0.4;

export function packPlaces(picked: readonly PickedCity[], catalog: readonly CatalogCity[]): string {
  const taken = new Set<CatalogCity>();
  const lines = picked.map((city) => {
    const known = new Set([city.label, city.key, ...city.names].map(fold));
    const same = catalog.filter((row) => row[2] === city.country && near([row[5], row[6]], city.center)
      && (known.has(fold(row[0])) || known.has(fold(row[1]))));
    for (const row of same) taken.add(row);
    const population = Math.max(0, ...same.map((row) => row[7]));
    return { population, line: line(city.label.replace(/,.*$/, ''), city.region ?? '', city.country, city.center[0], city.center[1], population, city.names) };
  });
  lines.sort((a, b) => b.population - a.population);
  const rest = catalog.filter((row) => !taken.has(row) && Number.isFinite(row[5]) && Number.isFinite(row[6]))
    .toSorted((a, b) => b[7] - a[7])
    .map((row) => line(row[0], fold(row[3]) === fold(row[0]) ? '' : row[3], row[2], row[5], row[6], row[7], fold(row[1]) === fold(row[0]) ? [] : [row[1]]));
  return [...lines.map((entry) => entry.line), ...rest].join('\n');
}

function line(name: string, region: string, country: string, lon: number, lat: number, population: number, names: readonly string[]): string {
  return [clean(name), clean(region), country, String(Math.round(lon * 1e4) / 1e4), String(Math.round(lat * 1e4) / 1e4),
    String(Math.round(population / 1000)), names.map(clean).filter(Boolean).join('|')].join('\t').trimEnd();
}
