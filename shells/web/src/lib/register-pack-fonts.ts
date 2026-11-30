// SPDX-License-Identifier: MPL-2.0
import { fontFacesFromAssets, type AssetFontFace, type RefusedFontAsset } from '../../../../engine/src/font-assets.ts';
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
  const own = [...new Set([...table.map(row => row.url), ...[...registered.values()].flatMap(record => record.url ? [record.url] : [])])];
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
export function packFontFamilies(): string[] { return [...new Set(table.map(face => face.family))]; }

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

async function loadFace(record: RegisteredPackFace): Promise<void> {
  if (record.face || typeof FontFace === 'undefined') return;
  record.loading ??= (async () => {
    const { row } = record;
    const bytes = await packFontBytes(row);
    const face = new FontFace(row.family, bytes, { weight: row.weight, style: row.style });
    await face.load();
    // A switch can finish while this request is still in flight.
    if (registered.get(keyOf(row)) !== record) return;
    document.fonts.add(face);
    record.face = face;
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
    return url && record.display ? [packFontRule(record.row, url)] : [];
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

function reconcileFaces(): void {
  const shadowed = new Set((locked ? [] : systemFamilies).map(family => family.toLowerCase()));
  const wanted = table.filter(face => !shadowed.has(face.family.toLowerCase()));
  const env = { tauri: hasTauriInternals(), packActive: packActive(), pageUrl: typeof location === 'undefined' ? '' : location.href ?? location.origin };
  const keep = new Map<string, 'bytes' | 'stylesheet'>(wanted.map(row => [keyOf(row), localFaces.has(row.id) || (row.redistribution?.travels === false && !row.redistribution.unrecorded) ? 'bytes' : packFontTransport(row.url, env)]));
  for (const [key, record] of registered) {
    if (keep.get(key) === record.transport && !!record.local === localFaces.has(record.row.id)) continue;
    if (record.face && typeof document !== 'undefined') document.fonts.delete(record.face);
    if (record.url) URL.revokeObjectURL(record.url);
    registered.delete(key);
  }
  const served = pageServedFamilies();
  for (const row of wanted) {
    const key = keyOf(row);
    const display = !served.has(row.family.toLowerCase());
    const record = registered.get(key);
    if (record) record.display = display;
    else registered.set(key, { row, transport: keep.get(key)!, display, local: localFaces.get(row.id) });
  }
  updateStylesheet();
  if (typeof document !== 'undefined') {
    for (const record of registered.values()) if (record.transport === 'bytes' && record.display) {
      void loadFace(record).catch(error => console.warn('Pack font could not load', error));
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
