// SPDX-License-Identifier: MPL-2.0
/**
 * The three hub pages over the generated pages: /info/formats/, /info/convert/ and
 * /info/music/. Each is a list of the pages in its folder, grouped by what a person wants to do.
 *
 * Pure data and pure functions, so a test can hold the groups to the format register, the
 * conversion list and the genre register without building the site. docs/build.ts draws the
 * pages. `icon` is an Etiquette doc icon (docs/etiquette-icons.ts).
 */
import { convertPageList, type ConvertPair, type FmtCatalog, type FmtEntry } from './formats-pages.ts';

/** The hub pages' slugs. Each is served as its folder: /info/formats/. */
export const HUB_SLUGS = { formats: 'formats/index', convert: 'convert/index', music: 'music/index' } as const;

export interface HubGroup<Item> { id: string; title: string; icon: string; items: Item[] }

/** Every format, by the job its reader has. A format is in one group. */
const FORMAT_GROUPS: ReadonlyArray<{ id: string; title: string; icon: string; tokens: readonly string[] }> = [
  { id: 'pictures', title: 'Pictures for screens', icon: 'eti-image', tokens: ['PNG', 'JPG', 'WEBP', 'AVIF', 'JXL', 'GIF', 'APNG', 'Animated WebP', 'BMP', 'ICO'] },
  { id: 'photos', title: 'Photos from a phone or camera', icon: 'eti-camera', tokens: ['HEIC', 'DNG', 'Camera RAW'] },
  { id: 'vectors', title: 'Logos and drawings', icon: 'eti-shapes', tokens: ['SVG', 'SVGZ', 'Animated SVG', 'Lottie', 'EMF', 'WMF', 'DXF'] },
  { id: 'print', title: 'Print', icon: 'eti-stamp', tokens: ['PDF', 'CMYK PDF', 'EPS', 'CMYK EPS', 'TIFF', 'CMYK TIFF'] },
  { id: 'documents', title: 'Slides, documents and courses', icon: 'eti-file', tokens: ['PPTX', 'DOCX', 'ODT', 'MD', 'TXT', 'HTML', 'SCORM'] },
  { id: 'design-files', title: 'Files from design apps', icon: 'eti-layers', tokens: ['Figma', 'Penpot', 'Illustrator', 'InDesign', 'Affinity', 'PSD', 'PSB', 'XCF'] },
  { id: 'video', title: 'Video', icon: 'eti-film', tokens: ['MP4', 'WEBM', 'MOV', 'MXF', 'ProRes', 'DNx'] },
  { id: 'edits', title: 'Edits from video apps', icon: 'eti-scissors', tokens: ['Premiere XML', 'EDL', 'OpenTimelineIO', 'FCPXML'] },
  { id: 'captions', title: 'Captions', icon: 'eti-chat', tokens: ['SRT', 'VTT', 'TTML', 'SCC'] },
  { id: 'sound', title: 'Sound and music', icon: 'eti-music', tokens: ['MP3', 'WAV', 'M4A', 'AAC', 'OGG', 'Opus', 'FLAC', 'MIDI', 'MOD'] },
  { id: 'data', title: 'Tables, contacts and calendars', icon: 'eti-table', tokens: ['CSV', 'XLSX', 'JSON', 'VCF', 'ICS'] },
  { id: 'colours', title: 'Colours and design tokens', icon: 'eti-palette', tokens: ['DTCG', 'Tokens Studio', 'ASE', 'GPL', 'CSS variables', 'SCSS'] },
  { id: 'fonts', title: 'Fonts', icon: 'eti-type', tokens: ['TTF', 'OTF', 'WOFF'] },
  { id: '3d', title: '3D models and light', icon: 'eti-box', tokens: ['GLB', 'glTF', 'STL', '3MF', 'EXR', 'Radiance HDR'] },
  { id: 'archives', title: 'Archives and packages', icon: 'eti-package', tokens: ['ZIP', 'GZ', 'TAR', 'RPM'] },
];

/** The format groups with their register entries. A format without a group, or a group with a
 *  format the register does not have, stops the build. */
export function formatHubGroups(catalog: FmtCatalog): Array<HubGroup<FmtEntry>> {
  const left = new Map(catalog.formats.map(f => [f.token, f]));
  const groups = FORMAT_GROUPS.map(({ tokens, ...group }) => ({
    ...group,
    items: tokens.map(token => {
      const entry = left.get(token);
      if (!entry) throw new Error(`docs/hub-pages.ts: "${token}" in the ${group.id} group is not in the format register, or is in two groups`);
      left.delete(token);
      return entry;
    }),
  }));
  if (left.size) throw new Error(`docs/hub-pages.ts: add ${[...left.keys()].join(', ')} to a group in FORMAT_GROUPS`);
  return groups;
}

const CONVERT_GROUPS: ReadonlyArray<{ id: string; title: string; icon: string; has: (from: string, to: string) => boolean }> = [
  { id: 'iphone', title: 'Open iPhone photos anywhere', icon: 'eti-camera', has: from => from === 'HEIC' },
  { id: 'fonts', title: 'Change a font file', icon: 'eti-type', has: from => ['TTF', 'OTF', 'WOFF'].includes(from) },
  { id: 'pdf', title: 'Make or open a PDF', icon: 'eti-file', has: (from, to) => from === 'PDF' || to === 'PDF' },
  { id: 'vectors', title: 'Switch between pictures and vectors', icon: 'eti-shapes', has: (from, to) => from === 'SVG' || to === 'SVG' },
  { id: 'web', title: 'Make pictures smaller for the web', icon: 'eti-globe', has: (_, to) => to === 'WEBP' },
  { id: 'pictures', title: 'Change a picture format', icon: 'eti-image', has: () => true },
];
/** The order the page shows the groups. The list above is the order a pair is matched in. */
const CONVERT_ORDER = ['iphone', 'pictures', 'web', 'pdf', 'vectors', 'fonts'];

/** The conversion pages, each in the first group that matches. */
export function convertHubGroups(catalog: FmtCatalog): Array<HubGroup<ConvertPair>> {
  const groups = CONVERT_GROUPS.map(({ has: _has, ...group }) => ({ ...group, items: [] as ConvertPair[] }));
  for (const pair of convertPageList(catalog)) {
    groups[CONVERT_GROUPS.findIndex(g => g.has(pair.inToken, pair.outToken))]!.items.push(pair);
  }
  return CONVERT_ORDER.map(id => groups.find(g => g.id === id)!).filter(g => g.items.length);
}

/** Conversions to offer beside one pair: the same input first, then the same output, then
 *  the way back. */
export function relatedConversions(pair: Pick<ConvertPair, 'slug' | 'inToken' | 'outToken'>, catalog: FmtCatalog, limit = 6): ConvertPair[] {
  const others = convertPageList(catalog).filter(p => p.slug !== pair.slug);
  return [
    ...others.filter(p => p.inToken === pair.inToken),
    ...others.filter(p => p.outToken === pair.outToken && p.inToken !== pair.inToken),
    ...others.filter(p => p.inToken === pair.outToken && p.outToken === pair.inToken),
  ].slice(0, limit);
}

/** What the music is for. `match` reads each genre's `uses` in docs/site/music-genres.json. */
const MUSIC_GROUPS: ReadonlyArray<{ id: string; title: string; icon: string; match: RegExp }> = [
  { id: 'study', title: 'Study and focus', icon: 'eti-coffee', match: /stud(?:y|ies)|focus|coding|reading and writing/i },
  { id: 'vlogs', title: 'Vlogs and travel videos', icon: 'eti-map-pin', match: /vlog|travel|road trip/i },
  { id: 'podcasts', title: 'Podcasts and talk', icon: 'eti-mic', match: /podcast|talk beds|voice-over/i },
  { id: 'games', title: 'Games and live streams', icon: 'eti-monitor', match: /gam(?:e|es|ing)\b|esports|stream/i },
  { id: 'sport', title: 'Sport and workouts', icon: 'eti-gauge', match: /sport|workout|gym|fitness|running/i },
  { id: 'products', title: 'Product and brand videos', icon: 'eti-sparkles', match: /product|brand videos|adverts?\b|\bads\b/i },
  { id: 'venues', title: 'Shops, cafés and bars', icon: 'eti-building', match: /shop|caf[eé]|boutique|restaurant|\bbar\b/i },
  { id: 'parties', title: 'Parties and events', icon: 'eti-users', match: /party|wedding|festival|event/i },
  { id: 'calm', title: 'Sleep, yoga and rest', icon: 'eti-sun', match: /sleep|yoga|meditat|spa\b|mindful/i },
  { id: 'christmas', title: 'Christmas', icon: 'eti-calendar', match: /christmas/i },
];

/** Genres by use, at most `limit` in a group. The genres that list the use first come first. */
export function musicHubGroups<Id extends string>(genres: ReadonlyArray<{ id: Id; uses: readonly string[] }>, limit = 8): Array<HubGroup<Id>> {
  return MUSIC_GROUPS.map(({ match, ...group }) => ({
    ...group,
    items: genres
      .map((g, order) => ({ id: g.id, order, at: g.uses.findIndex(use => match.test(use)) }))
      .filter(g => g.at >= 0)
      .sort((a, b) => a.at - b.at || a.order - b.order)
      .slice(0, limit)
      .map(g => g.id),
  })).filter(g => g.items.length);
}
