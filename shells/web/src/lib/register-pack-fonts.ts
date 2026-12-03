// SPDX-License-Identifier: MPL-2.0
import { fontFacesFromAssets, fontFromSharedRoot, fontStandIns, type AssetFontFace, type FontStandIn, type RefusedFontAsset } from '../../../../engine/src/font-assets.ts';
import { openDB } from '../bridge/db.ts';
import { assetInScope, readAssetScope } from './design-system/asset-scope.ts';
import { hasTauriInternals, instanceFetch, isCrossOrigin } from './instance.ts';
import { packActive } from './pack-store.ts';

/** Choose from an explicit environment so URL routing can be tested without a page. */
export function packFontTransport(url: string, env: {
  tauri: boolean; packActive: boolean; pageUrl: string;
}): 'stylesheet' | 'bytes' {
  return !env.tauri && !env.packActive && !isCrossOrigin(url, env.pageUrl) ? 'stylesheet' : 'bytes';
}

function cssString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    .replace(/\n/g, '\\a ').replace(/\r/g, '\\d ').replace(/\f/g, '\\c ')}"`;
}

export function packFontRule(row: AssetFontFace, url = row.url): string {
  return `@font-face{font-family:${cssString(row.family)};src:url(${cssString(url)});font-weight:${row.weight};font-style:${row.style};font-display:swap}`;
}

interface RegisteredPackFace {
  row: AssetFontFace;
  transport: 'stylesheet' | 'bytes';
  /** False when the page's own stylesheets already serve this family: no second download. */
  display: boolean;
  /** Families with no file that this face draws as their stand-in (plan 376), each under its own name. */
  standsIn: readonly string[];
  standInFaces?: FontFace[];
  /**
   * Stand-ins for the real faces of a shared root's row on the bytes route, which hold no
   * bytes: the browser asks for one only when text uses its family, and that request is
   * when the row's file is fetched (plan 376).
   */
  placeholders?: FontFace[];
  local?: Blob;
  bytes?: Promise<ArrayBuffer>;
  loading?: Promise<void>;
  face?: FontFace;
  url?: string;
}
const registered = new Map<string, RegisteredPackFace>();
let table: readonly AssetFontFace[] = [];
let locked = false;
let systemFamilies: readonly string[] = [];
let localFaces: ReadonlyMap<string, Blob> = new Map();
/** Family asked for, in lower case, to the stand-in that draws it on this page. */
let standIns: ReadonlyMap<string, FontStandIn> = new Map();
let revision = 0;
let sheet: HTMLStyleElement | undefined;
const keyOf = (face: AssetFontFace): string => JSON.stringify(face);

/**
 * Families the page's own stylesheets already serve, such as the platform faces. A pack's
 * copy of one adds no rule and loads no face: the page would fetch the same typeface twice.
 * The vector path still reads the pack's file through `packFontBytes`.
 */
function pageServedFamilies(): Set<string> {
  const families = new Set<string>();
  if (typeof document === 'undefined') return families;
  // The pack's own rules are told apart by their URLs, since a rule's sheet is not always traceable.
  const own = [...new Set([...table.map(row => row.url), ...[...registered.values()].flatMap(record => record.url ? [record.row.url, record.url] : [record.row.url])])];
  const read = (rules: CSSRuleList | undefined): void => {
    for (const rule of Array.from(rules ?? [])) {
      if (rule.cssText.startsWith('@font-face')) {
        if (own.some(url => rule.cssText.includes(url))) continue;
        const family = /font-family:\s*(?:"([^"]+)"|'([^']+)'|([^;}]+))/i.exec(rule.cssText);
        const name = (family?.[1] ?? family?.[2] ?? family?.[3] ?? '').trim().toLowerCase();
        if (name) families.add(name);
      } else read((rule as CSSGroupingRule).cssRules);
    }
  };
  for (const styleSheet of Array.from(document.styleSheets ?? [])) {
    if (sheet && styleSheet.ownerNode === sheet) continue;
    // A stylesheet from another origin refuses to list its rules.
    try { read(styleSheet.cssRules); } catch { /* not readable from this page */ }
  }
  return families;
}


export function packFontFaces(): readonly AssetFontFace[] { return table; }
export function packFontsLocked(): boolean { return locked; }
export function packFontsRevision(): number { return revision; }
/** The design system's own families. A shared root's faces stand in for others and are not offered. */
export function packFontFamilies(): string[] { return [...new Set(table.filter(face => !fontFromSharedRoot(face)).map(face => face.family))]; }
/** The stand-in that draws `family` on this page, or undefined when the family has a file of its own. */
export function packFontStandIn(family: string): FontStandIn | undefined { return standIns.get(family.trim().toLowerCase()); }
/** Every stand-in this page draws, in name order. */
export function packFontStandIns(): FontStandIn[] { return [...standIns.values()]; }

/** Read bytes once through the same transport used by connected and loaded packs. */
export function packFontBytes(row: AssetFontFace): Promise<ArrayBuffer> {
  const key = keyOf(row);
  const record = registered.get(key);
  if (!record) return Promise.reject(new Error(`Pack font is no longer active: ${row.id}`));
  record.bytes ??= (record.local ? Promise.resolve(new Response(record.local)) : instanceFetch(row.url, row.redistribution?.travels === false && !row.redistribution.unrecorded ? { cache: 'no-store' } : undefined)).then(async response => {
    if (!response.ok) throw new Error(`Pack font fetch failed: ${row.id} (${response.status})`);
    const blob = await response.blob();
    const { verifyAssetChecksum } = await import('../bridge/asset-checksum.ts');
    await verifyAssetChecksum(blob, row);
    return blob.arrayBuffer();
  }).catch(error => { record.bytes = undefined; throw error; });
  return record.bytes;
}

/**
 * A shared root's faces stand in for families a design system has no file for, so they
 * are fetched the first time a document asks for one of those families, and never before
 * (plan 376). A same-origin row is an `@font-face` rule, which the browser loads on first
 * use. On the bytes route a row gets a face per name with an empty source instead: the
 * browser tries it when text first uses the name, the attempt fails without a request, and
 * the failure starts the real load. Rows a design system lists for itself load as before.
 */
const EMPTY_FACE = 'url("data:font/woff2;base64,")';
let watched: FontFaceSet | undefined;

function armFace(record: RegisteredPackFace): void {
  if (record.placeholders || record.loading || typeof FontFace === 'undefined') return;
  const names = [...(record.display ? [record.row.family] : []), ...record.standsIn];
  record.placeholders = names.map(family => new FontFace(family, EMPTY_FACE, { weight: record.row.weight, style: record.row.style }));
  for (const face of record.placeholders) document.fonts.add(face);
}

function disarmFace(record: RegisteredPackFace): void {
  if (typeof document !== 'undefined') for (const face of record.placeholders ?? []) document.fonts.delete(face);
  record.placeholders = undefined;
}

function watchFirstUse(): boolean {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts as FontFaceSet | undefined;
  if (!fonts || typeof fonts.addEventListener !== 'function') return false;
  if (watched === fonts) return true;
  watched = fonts;
  const used = (event: Event): void => {
    const faces = (event as FontFaceSetLoadEvent).fontfaces ?? [];
    for (const record of registered.values()) {
      if (!record.placeholders?.some(face => faces.includes(face))) continue;
      disarmFace(record);
      void loadFace(record).catch(error => console.warn('Pack font could not load', error));
    }
  };
  fonts.addEventListener('loadingerror', used);
  fonts.addEventListener('loadingdone', used);
  return true;
}

async function loadFace(record: RegisteredPackFace): Promise<void> {
  if (record.face || record.standInFaces || typeof FontFace === 'undefined') return;
  record.loading ??= (async () => {
    const { row } = record;
    const bytes = await packFontBytes(row);
    const made = (family: string): Promise<FontFace> => new FontFace(family, bytes, { weight: row.weight, style: row.style }).load();
    const face = record.display ? await made(row.family) : undefined;
    const standInFaces = await Promise.all(record.standsIn.map(made));
    // A switch can finish while this request is still in flight.
    if (registered.get(keyOf(row)) !== record) return;
    for (const loaded of [face, ...standInFaces]) if (loaded) document.fonts.add(loaded);
    record.face = face;
    record.standInFaces = standInFaces;
    // Raster clones read stylesheet rules; their font bytes must match the live face.
    record.url = URL.createObjectURL(new Blob([bytes], { type: `font/${row.format}` }));
    updateStylesheet();
  })().catch(error => { record.loading = undefined; throw error; });
  await record.loading;
}

/** Settle background byte loads before export waits for the document's fonts. */
export async function ensurePackFonts(_root: Element): Promise<void> {
  await Promise.allSettled([...registered.values()].filter(record => record.transport === 'bytes')
    .map(record => record.loading));
}

function updateStylesheet(): void {
  if (typeof document === 'undefined') return;
  const rules = [...registered.values()].flatMap(record => {
    const url = record.transport === 'stylesheet' ? record.row.url : record.url;
    if (!url) return [];
    return [...(record.display ? [packFontRule(record.row, url)] : []),
      ...record.standsIn.map(family => packFontRule({ ...record.row, family }, url))];
  }).join('\n');
  if (!rules) { sheet?.remove(); sheet = undefined; return; }
  if (!sheet) {
    sheet = document.createElement('style');
    sheet.dataset.packFonts = '';
    document.head.appendChild(sheet);
  }
  if (sheet.textContent !== rules) sheet.textContent = rules;
}

/** Replace the active table, start required byte loads and unload outgoing faces. */
export function registerPackFonts(rows: readonly unknown[], owned?: ReadonlySet<string>, options: {
  locked?: boolean; systemFamilies?: readonly string[]; local?: ReadonlyMap<string, Blob>;
} = {}): readonly RefusedFontAsset[] {
  const result = fontFacesFromAssets(rows, owned);
  const previous = JSON.stringify([table, locked, systemFamilies, [...localFaces.keys()]]);
  table = result.faces;
  locked = options.locked === true;
  systemFamilies = options.systemFamilies ?? [];
  localFaces = options.local ?? new Map();
  const changed = JSON.stringify([table, locked, systemFamilies, [...localFaces.keys()]]) !== previous;
  if (changed) revision++;
  reconcileFaces();
  if (typeof document !== 'undefined') {
    if (changed) document.dispatchEvent(new Event('lolly:brand-fonts'));
  }
  return result.refused;
}

/** Update personal overrides after an upload or removal without rereading the catalog. */
export function setPackFontOverrides(families: readonly string[]): void {
  if (JSON.stringify(families) === JSON.stringify(systemFamilies)) return;
  systemFamilies = [...families];
  revision++;
  reconcileFaces();
}

function unloadFace(record: RegisteredPackFace): void {
  disarmFace(record);
  if (typeof document !== 'undefined') for (const face of [record.face, ...(record.standInFaces ?? [])]) if (face) document.fonts.delete(face);
  if (record.url) URL.revokeObjectURL(record.url);
}

function reconcileFaces(): void {
  const shadowed = new Set((locked ? [] : systemFamilies).map(family => family.toLowerCase()));
  const wanted = table.filter(face => !shadowed.has(face.family.toLowerCase()));
  const served = pageServedFamilies();
  // A family with no file of its own draws its stand-in under its own name (plan 376). A
  // family the table, the person or the page's own stylesheets have a face for keeps that face.
  const own = new Set([...table.map(face => face.family), ...systemFamilies].map(family => family.toLowerCase()));
  standIns = new Map<string, FontStandIn>(fontStandIns(wanted).filter(item => !own.has(item.asked.toLowerCase()) && !served.has(item.asked.toLowerCase()))
    .map(item => [item.asked.toLowerCase(), item]));
  const drawsFor = new Map<string, string[]>();
  for (const item of standIns.values()) for (const face of item.faces) drawsFor.set(keyOf(face), [...(drawsFor.get(keyOf(face)) ?? []), item.asked]);
  const env = { tauri: hasTauriInternals(), packActive: packActive(), pageUrl: typeof location === 'undefined' ? '' : location.href ?? location.origin };
  const keep = new Map<string, 'bytes' | 'stylesheet'>(wanted.map(row => [keyOf(row), localFaces.has(row.id) || (row.redistribution?.travels === false && !row.redistribution.unrecorded) ? 'bytes' : packFontTransport(row.url, env)]));
  for (const [key, record] of registered) {
    // A face loaded from bytes is made for each family it draws, so a change to that list makes the faces again.
    const names = record.transport === 'stylesheet' || (record.display === !served.has(record.row.family.toLowerCase())
      && JSON.stringify(record.standsIn) === JSON.stringify(drawsFor.get(key) ?? []));
    if (keep.get(key) === record.transport && !!record.local === localFaces.has(record.row.id) && names) continue;
    unloadFace(record);
    registered.delete(key);
  }
  for (const row of wanted) {
    const key = keyOf(row);
    const display = !served.has(row.family.toLowerCase());
    const standsIn = drawsFor.get(key) ?? [];
    const record = registered.get(key);
    if (record) { record.display = display; record.standsIn = standsIn; }
    else registered.set(key, { row, transport: keep.get(key)!, display, standsIn, local: localFaces.get(row.id) });
  }
  updateStylesheet();
  if (typeof document !== 'undefined') {
    for (const record of registered.values()) if (record.transport === 'bytes' && (record.display || record.standsIn.length)) {
      if (fontFromSharedRoot(record.row) && watchFirstUse()) armFace(record);
      else void loadFace(record).catch(error => console.warn('Pack font could not load', error));
    }
  }
}

let refresh = 0;
/** Catalog metadata is already routed and scoped by the shell's asset store. */
export async function refreshPackFonts(host: { tokens?: { isLocked?(): Promise<boolean> } }, systemFamilies: readonly string[]): Promise<void> {
  const generation = ++refresh;
  const db = await openDB();
  const { hostedPackFonts } = await import('./design-system/hosted-fonts.ts');
  const hosted = await hostedPackFonts(db);
  const [rows, scope, isLocked] = await Promise.all([db.getAll('asset-meta'), readAssetScope(db), host.tokens?.isLocked?.() ?? false]);
  if (generation !== refresh) return;
  const owned = new Set(rows.filter(row => assetInScope(row.id, scope)).map(row => row.id));
  const refused = registerPackFonts(hosted?.rows ?? rows, hosted ? undefined : owned, { locked: isLocked, systemFamilies, local: hosted?.local });
  for (const refusal of refused) if (refusal.reason !== 'inactive-system') console.warn('Pack font row refused', refusal.reason, refusal.row);
}
