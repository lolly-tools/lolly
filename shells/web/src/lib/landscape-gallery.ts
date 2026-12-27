// SPDX-License-Identifier: MPL-2.0
// The atlas keeps its positions when a workspace policy filters the choices.
export const columns = 6;
export const landscapes: readonly string[] = [
  'beach',
  'ocean',
  'aerial',
  'swell',
  'swiss',
  'glacier',
  'austria',
  'noosa',
  'main-beach',
  'sunshine',
  'river',
  'everglades',
  'city',
  'southbank',
  'riverside',
  'paddington',
  'red-hill',
  'stuart',
  'mindil',
  'nightcliff',
  'cradle',
  'hong-kong',
  'guangzhou',
  'london',
  'prague',
  'nuremberg',
  'algarve',
  'andalusia',
  'jungle',
  'road',
  'country',
  'wynnum',
  'moreton-bay',
  'linuxcaffe',
  'calgary',
  'berlaymont',
  'timpanogos',
  'data-centre',
  'server-room',
  'office',
  'boardroom',
];

export function landscapeMark(value: string): string {
  const index = landscapes.indexOf(value);
  if (index < 0) return '';
  const rows = Math.ceil(landscapes.length / columns);
  const x = ((index % columns) / (columns - 1)) * 100;
  const y = (Math.floor(index / columns) / (rows - 1)) * 100;
  return `<span class="landscape-still" style="background-size:${columns * 100}% ${rows * 100}%;background-position:${x}% ${y}%"></span>`;
}
