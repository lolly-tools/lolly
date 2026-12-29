// SPDX-License-Identifier: MPL-2.0
/**
 * Pure page-model logic for the format side-door pages (plan 116 workstream A).
 *
 * Everything here is a deterministic transform over the already-parsed format
 * register (docs/site/formats-catalog.json). It has NO filesystem or DOM
 * dependency and NO import side effects, so a unit test can import it directly
 * (docs/build.ts cannot be imported: it reads the catalog and runs build() at
 * import time). build.ts owns the wiring - it loads the register, calls these
 * functions, renders the HTML chrome and writes the files.
 *
 * The register is the single source of truth. Every generated page, every row in
 * capabilities.json and every convert page is derived from it, so a page can
 * never promise a format the register does not list, and the drift test
 * (tests/formats-pages-drift.test.ts) pins the register-to-pages bijection both
 * ways.
 */

/**
 * What Lolly reads and writes in a format's own metadata containers, and what
 * survives an ingest then re-export round trip (plans/144 O1). `reads`/`writes`
 * use one controlled vocabulary (see METADATA_VOCAB); an empty array means none.
 * Every claim here is checked against the real writer by
 * the claim tests under tests/, so the register cannot drift from the code.
 */
export interface FmtMetadata {
  reads: string[];
  writes: string[];
  preserves: 'full' | 'partial' | 'none' | 'n/a';
  note?: string;
}

/** The only tokens `reads`/`writes` may contain. No 'none' token: use []. */
export const METADATA_VOCAB = [
  'exif', 'xmp', 'iptc', 'dc', 'core-props', 'id3', 'info', 'prodid', 'c2pa',
] as const;

/** Display names for the vocabulary, used on the convert pages and in llms.txt. */
export const METADATA_LABEL: Record<string, string> = {
  exif: 'EXIF',
  xmp: 'XMP',
  iptc: 'IPTC',
  dc: 'Dublin Core',
  'core-props': 'Office core properties',
  id3: 'ID3',
  info: 'RIFF INFO',
  prodid: 'PRODID',
  c2pa: 'Content Credential',
};

/** One format entry, matching the shape in docs/site/formats-catalog.json. */
export interface FmtEntry {
  token: string;
  name: string;
  full: string;
  category: string;
  dir: 'in' | 'out' | 'both';
  features: string[];
  desc: string;
  metadata: FmtMetadata;
}

/** The parsed register: the feature label map plus the format array. */
export interface FmtCatalog {
  features: Record<string, string>;
  specifics?: Record<string, string[]>;
  unsupported?: Record<string, string[]>;
  formats: FmtEntry[];
}

/**
 * A url-safe slug for a format token. Lowercase, every run of non-alphanumeric
 * characters becomes a single hyphen, and the ends are trimmed. So "CMYK PDF"
 * becomes "cmyk-pdf", "Animated WebP" becomes "animated-webp" and "glTF" becomes
 * "gltf". Uniqueness across the register is asserted by the drift test.
 */
export function tokenSlug(token: string): string {
  return token
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Does Lolly read this format? True for import and round-trip formats. */
export function reads(entry: FmtEntry): boolean {
  return entry.dir !== 'out';
}

/** Does Lolly write this format? True for export and round-trip formats. */
export function writes(entry: FmtEntry): boolean {
  return entry.dir !== 'in';
}

/** The feature keys resolved to their human labels, unknown keys dropped. */
export function featureLabels(entry: FmtEntry, catalog: FmtCatalog): string[] {
  return entry.features.map((k) => catalog.features[k]).filter((v): v is string => typeof v === 'string');
}

/**
 * The machine-readable claims file (/info/capabilities.json). Built straight from
 * the register so an agent can ask "what does Lolly do with format X" without
 * scraping a page. Platform-neutral and server-free: it is a static JSON.
 */
export interface CapabilityRow {
  token: string;
  name: string;
  category: string;
  dir: 'in' | 'out' | 'both';
  reads: boolean;
  writes: boolean;
  roundTrips: boolean;
  features: string[];
  /** The register's metadata claims, verbatim (plans/144 O1). */
  metadata: FmtMetadata;
}
export interface CapabilitiesDoc {
  generator: 'lolly';
  license: 'MPL-2.0';
  offers: 0;
  url: string;
  formats: CapabilityRow[];
}
export function buildCapabilities(catalog: FmtCatalog, opts: { url?: string } = {}): CapabilitiesDoc {
  return {
    generator: 'lolly',
    license: 'MPL-2.0',
    offers: 0,
    url: opts.url ?? 'https://lolly.tools',
    formats: catalog.formats.map((f) => ({
      token: f.token,
      name: f.name,
      category: f.category,
      dir: f.dir,
      reads: reads(f),
      writes: writes(f),
      roundTrips: f.dir === 'both',
      features: [...f.features],
      metadata: {
        reads: [...f.metadata.reads],
        writes: [...f.metadata.writes],
        preserves: f.metadata.preserves,
        ...(f.metadata.note ? { note: f.metadata.note } : {}),
      },
    })),
  };
}

/** Every per-format page the generator emits: one per register format, in order. */
export function formatPageList(catalog: FmtCatalog): Array<{ token: string; slug: string }> {
  return catalog.formats.map((f) => ({ token: f.token, slug: tokenSlug(f.token) }));
}

/**
 * The tool a format page's "do it now" link opens. Lolly has no generic convert
 * surface, so most formats point at Assets (/#/a) where the reader picks a
 * tool that opens or makes the file. A few formats have one obvious on-device
 * tool, listed here and nowhere else so the mapping stays reviewable.
 */
export const FORMAT_TOOL_HINTS: Record<string, string> = {
  // The Convert view reads these photo formats and swaps these font containers, so
  // a format page for one of them opens the view.
  HEIC: '#/convert',
  AVIF: '#/convert',
  TIFF: '#/convert',
  WOFF: '#/convert',
  TTF: '#/convert',
  OTF: '#/convert',
  // The PDF utilities.
  PDF: '#/tool/pages',
  // A course package comes out of a Design deck's export panel and nowhere else.
  SCORM: '#/tool/design',
};

/** The app hash a format page's "do it now" link opens (Assets by default). */
export function formatAppHash(entry: FmtEntry): string {
  return FORMAT_TOOL_HINTS[entry.token] ?? '#/a';
}

/** The rendered model for one per-format side-door page. */
export interface FormatPageModel {
  token: string;
  slug: string;
  name: string;
  full: string;
  category: string;
  dir: 'in' | 'out' | 'both';
  reads: boolean;
  writes: boolean;
  roundTrips: boolean;
  desc: string;
  features: string[];
  featureLabels: string[];
  /** True when the format keeps a Content Credential (the `provenance` feature). */
  provenance: boolean;
  /** The page title seed (build.ts appends " - Lolly"). */
  title: string;
  /** The social/search description. */
  description: string;
  /** The direction sentence: reads, writes, or both. */
  direction: string;
  /** The app hash the "do it now" link opens. */
  appHash: string;
}

/** The one-line description of what Lolly does with a format, keyed by direction. */
function directionSentence(name: string, entry: FmtEntry): string {
  if (entry.dir === 'both') return `Lolly opens ${name} files and makes them, all on your device.`;
  if (entry.dir === 'in') return `Lolly opens ${name} files on your device.`;
  return `Lolly makes ${name} files on your device.`;
}

/** The first sentence of a format page's description, by direction. */
const FORMAT_ABOUT: Record<FmtEntry['dir'], (name: string) => string> = {
  both: name => `${name}: what the format is for, what Lolly keeps from a file and how to make one.`,
  in: name => `${name}: what the format is for and what Lolly keeps when you open a file.`,
  out: name => `${name}: what the format is for and how to make a file with Lolly.`,
};

export function buildFormatPageModel(entry: FmtEntry, catalog: FmtCatalog): FormatPageModel {
  const r = reads(entry);
  const w = writes(entry);
  const labels = featureLabels(entry, catalog);
  const provenance = entry.features.includes('provenance');
  return {
    token: entry.token,
    slug: tokenSlug(entry.token),
    name: entry.name,
    full: entry.full,
    category: entry.category,
    dir: entry.dir,
    reads: r,
    writes: w,
    roundTrips: entry.dir === 'both',
    desc: entry.desc,
    features: [...entry.features],
    featureLabels: labels,
    provenance,
    title: `${entry.name} file format`,
    description: `${FORMAT_ABOUT[entry.dir](entry.name)} Free, on your own device, with no account.`,
    direction: directionSentence(entry.name, entry),
    appHash: formatAppHash(entry),
  };
}

/**
 * The curated set of high-intent conversion pages. NOT the cartesian product
 * (that would be thousands of pages): each pair is a real search a reader types,
 * where the input is a format Lolly reads and the output a format Lolly writes.
 * Kept as a named constant so the list is reviewable in one place. Each pair is
 * [inputToken, outputToken] and both tokens must exist in the register with the
 * right direction, which convertPageList() and the drift test both enforce.
 */
export const CONVERT_PAIRS: ReadonlyArray<readonly [string, string]> = [
  // iPhone photos into the everyday formats.
  ['HEIC', 'JPG'],
  ['HEIC', 'PNG'],
  ['HEIC', 'WEBP'],
  // The common raster round of trips.
  ['JPG', 'PNG'],
  ['PNG', 'JPG'],
  ['WEBP', 'PNG'],
  ['WEBP', 'JPG'],
  ['PNG', 'WEBP'],
  ['JPG', 'WEBP'],
  ['AVIF', 'PNG'],
  ['AVIF', 'JPG'],
  ['TIFF', 'PNG'],
  ['TIFF', 'JPG'],
  // Raster and vector crossings people search for.
  ['PNG', 'SVG'],
  ['SVG', 'PNG'],
  ['PDF', 'PNG'],
  ['PDF', 'SVG'],
  ['SVG', 'PDF'],
  ['JPG', 'PDF'],
  ['WEBP', 'PDF'],
  // Fonts, on device.
  ['TTF', 'WOFF'],
  ['OTF', 'WOFF'],
  ['WOFF', 'TTF'],
];

/** A convert page after the register has confirmed both tokens and directions. */
export interface ConvertPair {
  inToken: string;
  outToken: string;
  slug: string;
  in: FmtEntry;
  out: FmtEntry;
}

/**
 * The convert pages the generator emits. Each pair in CONVERT_PAIRS is resolved
 * against the register: the input token must exist and be readable, the output
 * token must exist and be writable. A pair that fails throws, so a register edit
 * that drops a format or flips its direction breaks the build loudly rather than
 * shipping a page that promises a conversion Lolly can no longer do.
 */
export function convertPageList(catalog: FmtCatalog): ConvertPair[] {
  const byToken = new Map(catalog.formats.map((f) => [f.token, f]));
  return CONVERT_PAIRS.map(([inToken, outToken]) => {
    const inEntry = byToken.get(inToken);
    const outEntry = byToken.get(outToken);
    if (!inEntry) throw new Error(`convert pair ${inToken}->${outToken}: input token "${inToken}" is not in the register`);
    if (!outEntry) throw new Error(`convert pair ${inToken}->${outToken}: output token "${outToken}" is not in the register`);
    if (!reads(inEntry)) throw new Error(`convert pair ${inToken}->${outToken}: Lolly does not read "${inToken}"`);
    if (!writes(outEntry)) throw new Error(`convert pair ${inToken}->${outToken}: Lolly does not write "${outToken}"`);
    return {
      inToken,
      outToken,
      slug: `${tokenSlug(inToken)}-to-${tokenSlug(outToken)}`,
      in: inEntry,
      out: outEntry,
    };
  });
}

/** The image converter's output formats that also keep photo details. */
const CONVERT_IMAGE_OUT = new Set(['PNG', 'JPG', 'WEBP']);
/** The image converter's readable input tokens. */
const CONVERT_IMAGE_IN = new Set(['HEIC', 'JPG', 'PNG', 'WEBP', 'AVIF', 'TIFF']);
/** The font converter's tokens. */
const FONT_TOKENS = new Set(['TTF', 'OTF', 'WOFF']);

/** True for an image pair the Convert view carries photo details across. */
const isImagePair = (inToken: string, outToken: string): boolean => CONVERT_IMAGE_IN.has(inToken) && CONVERT_IMAGE_OUT.has(outToken);
/** True for a font container pair. */
const isFontPair = (inToken: string, outToken: string): boolean => FONT_TOKENS.has(inToken) && FONT_TOKENS.has(outToken);

/**
 * Where the app makes a conversion. Convert takes every pair but two. A PDF becomes SVGs in
 * the asset library, which asks for the pages and saves each one as an SVG, and a picture
 * becomes an SVG with Trace image in Lolly Design.
 */
export type ConvertRoute = 'convert' | 'library' | 'trace';
export function convertRoute(inToken: string, outToken: string): ConvertRoute {
  if (outToken !== 'SVG') return 'convert';
  return inToken === 'PDF' ? 'library' : 'trace';
}
const ROUTE_HASH: Record<ConvertRoute, string> = { convert: '#/convert', library: '#/a', trace: '#/tool/design' };

/** The app hash a convert page's button opens. */
export function convertAppHash(inToken: string, outToken: string): string {
  return ROUTE_HASH[convertRoute(inToken, outToken)];
}

/** The name of an output in the converter's Output format list, as
 *  shells/web/src/lib/convert-codecs.ts has them. */
export function convertOption(inToken: string, outToken: string): string {
  if (inToken === 'PDF' && outToken === 'PNG') return 'PNG images for every page (.zip)';
  const names: Record<string, string> = { PNG: 'PNG (.png)', JPG: 'JPEG (.jpg)', WEBP: 'WebP (.webp)', PDF: 'PDF (.pdf)', WOFF: 'Web font (.woff)', TTF: 'TrueType (.ttf)' };
  const name = names[outToken];
  if (!name) throw new Error(`convert pair ${inToken}->${outToken}: no Output format option is recorded for "${outToken}"`);
  return name;
}

/** The rendered model for one convert side-door page. */
export interface ConvertPageModel {
  inToken: string;
  outToken: string;
  slug: string;
  inName: string;
  outName: string;
  inDesc: string;
  outDesc: string;
  /** True when the output format keeps a Content Credential. */
  provenance: boolean;
  outFeatureLabels: string[];
  title: string;
  description: string;
  route: ConvertRoute;
  /** The Output format to pick in the converter; empty on the other two routes. */
  option: string;
  appHash: string;
  /**
   * The metadata containers BOTH sides speak: the input's `reads` intersected
   * with the output's `writes`, as display labels. Derived from the register, so
   * it moves when a claim moves.
   */
  carriesLabels: string[];
  /**
   * Which carry story this pair actually gets. 'converter' is the image
   * converter's own carry (plans/144 Wave 1) and is the only pair kind where
   * Lolly moves fields from the source file into the output; 'font' is the
   * on-device container swap, where the whole font passes through; 'none' is
   * every other pair, where the output is rendered fresh.
   */
  carryKind: 'converter' | 'font' | 'none';
}

/** The carry story for a pair, by what the Convert view does with that pair. */
function carryKindFor(inToken: string, outToken: string): ConvertPageModel['carryKind'] {
  if (isImagePair(inToken, outToken)) return 'converter';
  if (isFontPair(inToken, outToken)) return 'font';
  return 'none';
}

/** "reads exif, xmp; writes exif, xmp, c2pa; round trip partial" - the register's
 *  metadata claims for one format, as one flat clause for llms.txt. */
export function metadataClause(m: FmtMetadata): string {
  const list = (v: string[]): string => (v.length ? v.join(', ') : 'nothing');
  return `reads ${list(m.reads)}; writes ${list(m.writes)}; round trip ${m.preserves}`;
}

/**
 * The Formats section for /info/llms.txt. One line per per-format page, plus a
 * pointer to the machine-readable capabilities.json and the convert pages. Pure,
 * so the llms test can assert on it without building the site.
 *
 * The metadata claims ride INLINE on each format's existing line: the pinned test
 * counts "- [" lines against the register, so a second bullet per format would
 * break the bijection it guards.
 */
export function llmsFormatsSection(catalog: FmtCatalog, opts: { url?: string } = {}): string {
  const url = opts.url ?? 'https://lolly.tools';
  const lines = catalog.formats.map((f) => {
    const dir = f.dir === 'both' ? 'reads and writes' : f.dir === 'in' ? 'reads' : 'writes';
    return `- [${f.name}](${url}/info/formats/${tokenSlug(f.token)}/): Lolly ${dir} ${f.name}.` +
      ` Metadata: ${metadataClause(f.metadata)}.`;
  });
  return `## Formats

Machine-readable capabilities (no scraping): ${url}/info/capabilities.json - a
static JSON of every format, whether Lolly reads it, writes it, or both, its
features and its metadata claims. The same formats grouped by use:
${url}/info/formats/. Conversions, one page each: ${url}/info/convert/.

Each line below ends with what Lolly reads and writes in that format's own
metadata containers (exif, xmp, iptc, dc, core-props, id3, info, prodid, c2pa),
and what survives an ingest then re-export round trip: full, partial, none, or
n/a for a one-direction format. Those claims are tested against the real writers,
so they describe the code rather than an intention.

${lines.join('\n')}`;
}

/** The first sentence of a conversion page's description, by route. */
const CONVERT_HOW: Record<ConvertRoute, (from: string, to: string) => string> = {
  convert: (from, to) => `Convert ${from} to ${to} in your browser: add the file, choose ${to} and download the copy.`,
  library: (from, to) => `Save the pages of a ${from} as ${to} files in your browser.`,
  trace: (from, to) => `Trace a ${from} into ${to} shapes in your browser with Lolly Design.`,
};

export function buildConvertPageModel(pair: ConvertPair, catalog: FmtCatalog): ConvertPageModel {
  const route = convertRoute(pair.inToken, pair.outToken);
  return {
    inToken: pair.inToken,
    outToken: pair.outToken,
    slug: pair.slug,
    inName: pair.in.name,
    outName: pair.out.name,
    inDesc: pair.in.desc,
    outDesc: pair.out.desc,
    provenance: pair.out.features.includes('provenance'),
    outFeatureLabels: featureLabels(pair.out, catalog),
    title: `Convert ${pair.in.name} to ${pair.out.name}`,
    description: `${CONVERT_HOW[route](pair.in.name, pair.out.name)} Free, with no account and nothing to upload.`,
    route,
    option: route === 'convert' ? convertOption(pair.inToken, pair.outToken) : '',
    appHash: convertAppHash(pair.inToken, pair.outToken),
    carriesLabels: pair.in.metadata.reads
      .filter((r) => pair.out.metadata.writes.includes(r))
      .map((r) => METADATA_LABEL[r] ?? r),
    carryKind: carryKindFor(pair.inToken, pair.outToken),
  };
}
