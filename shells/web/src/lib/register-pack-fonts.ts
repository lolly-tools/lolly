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
  bytes?: Promise<ArrayBuffer>;
  loading?: Promise<void>;
  face?: FontFace;
  url?: string;
}
const registered = new Map<string, RegisteredPackFace>();
let table: readonly AssetFontFace[] = [];
let locked = false;
let systemFamilies: readonly string[] = [];
let revision = 0;
let sheet: HTMLStyleElement | undefined;
const keyOf = (face: AssetFontFace): string => JSON.stringify(face);

export function packFontFaces(): readonly AssetFontFace[] { return table; }
export function packFontsLocked(): boolean { return locked; }
export function packFontsRevision(): number { return revision; }
export function packFontFamilies(): string[] { return [...new Set(table.map(face => face.family))]; }

/** Read bytes once through the same transport used by connected and loaded packs. */
export function packFontBytes(row: AssetFontFace): Promise<ArrayBuffer> {
  const key = keyOf(row);
  const record = registered.get(key);
  if (!record) return Promise.reject(new Error(`Pack font is no longer active: ${row.id}`));
  record.bytes ??= instanceFetch(row.url).then(async response => {
    if (!response.ok) throw new Error(`Pack font fetch failed: ${row.id} (${response.status})`);
    const blob = await response.blob();
    const { verifyAssetChecksum } = await import('../bridge/assets.ts');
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
    return url ? [packFontRule(record.row, url)] : [];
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
  locked?: boolean; systemFamilies?: readonly string[];
} = {}): readonly RefusedFontAsset[] {
  const result = fontFacesFromAssets(rows, owned);
  const previous = JSON.stringify([table, locked, systemFamilies]);
  table = result.faces;
  locked = options.locked === true;
  systemFamilies = options.systemFamilies ?? [];
  const changed = JSON.stringify([table, locked, systemFamilies]) !== previous;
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
  const keep = new Map(wanted.map(row => [keyOf(row), packFontTransport(row.url, env)]));
  for (const [key, record] of registered) {
    if (keep.get(key) === record.transport) continue;
    if (record.face && typeof document !== 'undefined') document.fonts.delete(record.face);
    if (record.url) URL.revokeObjectURL(record.url);
    registered.delete(key);
  }
  for (const row of wanted) {
    const key = keyOf(row);
    if (!registered.has(key)) registered.set(key, { row, transport: keep.get(key)! });
  }
  updateStylesheet();
  if (typeof document !== 'undefined') {
    for (const record of registered.values()) if (record.transport === 'bytes') {
      void loadFace(record).catch(error => console.warn('Pack font could not load', error));
    }
  }
}

let refresh = 0;
/** Catalog metadata is already routed and scoped by the shell's asset store. */
export async function refreshPackFonts(host: { tokens?: { isLocked?(): Promise<boolean> } }, systemFamilies: readonly string[]): Promise<void> {
  const generation = ++refresh;
  const db = await openDB();
  const [rows, scope, isLocked] = await Promise.all([db.getAll('asset-meta'), readAssetScope(db), host.tokens?.isLocked?.() ?? false]);
  if (generation !== refresh) return;
  const owned = new Set(rows.filter(row => assetInScope(row.id, scope)).map(row => row.id));
  const refused = registerPackFonts(rows, owned, { locked: isLocked, systemFamilies });
  for (const refusal of refused) if (refusal.reason !== 'inactive-system') console.warn('Pack font row refused', refusal.reason, refusal.row);
}
