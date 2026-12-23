// SPDX-License-Identifier: MPL-2.0
/**
 * The brand's colours, logos and icons for the creative apps a person already has
 * (plan 443).
 *
 * The desktop app finds those apps and puts the files in each one's own folders
 * (shells/tauri-desktop/src-tauri/src/creative_apps.rs). Switching an app on in Settings
 * is the permission, and from then on `keepCreativeApps` keeps its files current.
 * Everywhere else the same files download, or go to an app through the share sheet on a
 * phone or tablet. This module is loaded when the list opens or an app is switched on.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { designMaterialOf } from '../../../../engine/src/design-system.ts';
import { libCategory } from './asset-category.ts';
import { listLogos, type LogoHost } from './brand-logos.ts';
import { bustLivePalette, livePalette } from './live-palette.ts';
import { sanitizeSvgToString } from '../bridge/svg-sanitize.ts';
import { splitPalette } from './swatches.ts';
import { exportSwatches, paletteEntriesToSwatches } from './swatch-export.ts';
import { symbolLibrary, type SymbolSource } from './symbol-library.ts';
import type { TauriInvoke } from './nearby-boot.ts';

const STATES = ['new-app', 'none', 'current', 'older', 'gone', 'edited'] as const;
export type CreativeAppState = (typeof STATES)[number];
/** `follows`: the person switched this app on, for this design system or another. */
export interface CreativeApp { id: string; name: string; state: CreativeAppState; follows: boolean }

/** The brand's palette, ready to hand to an app. */
export interface BrandPalette {
  /** The design system's name, which the app shows as the palette's name. */
  name: string;
  /** The same name as a file name part. */
  slug: string;
  gpl: string;
  /** Logos and icons as one symbol library, or null when there are none. Read once, on
   *  first use. Rejects when they could not be read, which is not the same as none. */
  symbols(): Promise<string | null>;
  file(kind: PaletteFileKind): Promise<{ blob: Blob; filename: string }>;
}

export type PaletteFileKind = 'gpl' | 'ase' | 'blender' | 'symbols' | 'procreate';

export interface PaletteFile { kind: PaletteFileKind; apps: readonly string[]; ext: string }

/** Which apps open which file. App names are not translated. */
export const PALETTE_FILES: readonly PaletteFile[] = [
  { kind: 'gpl', apps: ['GIMP', 'Inkscape', 'Krita', 'LibreOffice', 'Scribus'], ext: '.gpl' },
  { kind: 'symbols', apps: ['Inkscape', 'Krita'], ext: '.svg' },
  { kind: 'ase', apps: ['Photoshop', 'Illustrator', 'InDesign', 'Affinity'], ext: '.ase' },
  { kind: 'blender', apps: ['Blender'], ext: '.zip' },
];

/** The apps the desktop app can find and fill (shells/tauri-shared/creative-apps/apps.json). */
export const PLACED_APPS: ReadonlySet<string> = new Set(['GIMP', 'Inkscape', 'Krita', 'LibreOffice', 'Blender']);

/** The same for the apps that exist on a phone or tablet. */
export function mobilePaletteFiles(ua: string): PaletteFile[] {
  const adobe: PaletteFile = { kind: 'ase', apps: ['Affinity', 'Photoshop', 'Illustrator'], ext: '.ase' };
  return /Android/.test(ua)
    ? [{ kind: 'gpl', apps: ['Krita'], ext: '.gpl' }, adobe]
    : [{ kind: 'procreate', apps: ['Procreate'], ext: '.swatches' }, adobe];
}

/** Procreate holds 30 colours in one palette. */
const PROCREATE_MAX = 30;

/** Procreate's own palette file: one JSON entry in a zip, each colour as HSB from 0 to 1. */
export async function procreateSwatches(name: string, hexes: readonly string[]): Promise<Uint8Array> {
  const { strToU8, zipSync } = await import('fflate');
  const swatches = hexes.slice(0, PROCREATE_MAX).map((hex) => {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];
    const max = Math.max(r, g, b), span = max - Math.min(r, g, b);
    const turn = span === 0 ? 0 : max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4;
    return { hue: turn / 6, saturation: max === 0 ? 0 : span / max, brightness: max, alpha: 1, colorSpace: 0 };
  });
  return zipSync({ 'Swatches.json': strToU8(JSON.stringify([{ name, swatches }])) });
}

/** No symbol panel is pleasant past this many. */
const MAX_SYMBOLS = 600;

type SymbolHost = HostV1 & LogoHost;

/** The brand's own marks first, then its library's logos and icons. Vectors only. */
async function brandSymbols(host: HostV1, name: string): Promise<string | null> {
  const wanted: Array<{ name: string; url: string; own?: boolean }> = [];
  for (const slot of await listLogos(host as SymbolHost)) {
    // A shipped mark is in the library below, under its own name.
    if (slot.shipped || slot.format !== 'svg') { URL.revokeObjectURL(slot.url); continue; }
    wanted.push({ name: slot.identity === 'default' ? slot.label : `${slot.identity} ${slot.label}`, url: slot.url, own: true });
  }
  const library = await host.assets.query({ type: 'vector' });
  for (const kind of ['logos', 'icons']) {
    for (const ref of library) {
      const tags = (ref.meta?.tags as string[] | undefined) ?? [];
      const is = libCategory(ref) === kind || (kind === 'icons' && (tags.includes('icon') || tags.includes('icons')) && libCategory(ref) !== 'logos');
      if (is && ref.format === 'svg' && ref.url) wanted.push({ name: String(ref.meta?.name ?? ref.id.split('/').pop()), url: ref.url });
    }
  }
  const sources: SymbolSource[] = [];
  const queue = wanted.slice(0, MAX_SYMBOLS);
  // A few at a time: a library can hold hundreds of icons.
  for (let at = 0; at < queue.length; at += 12) {
    const batch = await Promise.all(queue.slice(at, at + 12).map(async ({ name: title, url, own }) => {
      try {
        const answer = await fetch(url);
        // A file that is gone costs only itself. Any other failure costs the whole reading,
        // or a bad moment would look like a brand with no logos.
        if (answer.status === 404 || answer.status === 410) return null;
        if (!answer.ok) throw new Error(`logo ${answer.status}`);
        const text = await answer.text();
        return await sanitizeSvgToString(text).then(svg => ({ name: title, svg }), () => null);
      } finally { if (own) URL.revokeObjectURL(url); }
    }));
    sources.push(...batch.filter(one => one !== null));
  }
  return symbolLibrary(name, sources);
}

/** The part of a name a file name can hold; the desktop app accepts nothing else. */
export function brandSlug(name: string): string {
  return name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'brand';
}

/** Null when the design system has no colours to give. */
export async function brandPalette(host: HostV1): Promise<BrandPalette | null> {
  // Asked first, because livePalette answers a system with no colours with a stand-in set.
  if (!(await host.tokens?.colors?.())?.length) return null;
  // Read again each time: the colours can change under the same design system.
  bustLivePalette(host);
  const [entries, snapshot] = await Promise.all([livePalette(host), host.tokens?.snapshot?.().catch(() => null)]);
  // One line: the name sits on a line of its own in the file.
  const name = (snapshot?.system?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Lolly';
  const swatches = paletteEntriesToSwatches(splitPalette(entries).core);
  const gpl = await exportSwatches(swatches, 'gpl', name).blob.text();
  const slug = brandSlug(name);
  let read: Promise<string | null> | null = null;
  const symbols = (): Promise<string | null> => (read ??= brandSymbols(host, name).catch((error: unknown) => { read = null; throw error; }));
  return {
    name, slug, gpl, symbols,
    file: async (kind) => {
      if (kind === 'procreate') return { blob: new Blob([await procreateSwatches(name, swatches.map(one => one.hex)) as BlobPart], { type: 'application/octet-stream' }), filename: `${slug}.swatches` };
      if (kind === 'symbols') {
        const svg = await symbols();
        if (!svg) throw new Error('no symbols');
        return { blob: new Blob([svg], { type: 'image/svg+xml' }), filename: `${slug}-symbols.svg` };
      }
      if (kind !== 'blender') return exportSwatches(swatches, kind, name);
      const { blenderExtension } = await import('@lolly-tools/node-shell/blender-extension');
      return { blob: new Blob([blenderExtension(gpl) as BlobPart], { type: 'application/zip' }), filename: `${slug}-blender.zip` };
    },
  };
}

/** Read the desktop app's answer defensively: known states only, names capped. */
export function parseCreativeApps(value: unknown): CreativeApp[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 64).flatMap((raw): CreativeApp[] => {
    if (!raw || typeof raw !== 'object') return [];
    const { id, name, state, follows } = raw as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(id) || typeof name !== 'string' || !STATES.includes(state as CreativeAppState)) return [];
    return [{ id, name: name.slice(0, 80), state: state as CreativeAppState, follows: follows === true }];
  });
}

const kit = async (palette: BrandPalette) => ({
  slug: palette.slug, palette: palette.gpl,
  ...await palette.symbols().then(symbols => ({ symbols, keepSymbols: false }), () => ({ symbols: null, keepSymbols: true })),
});

/** One at a time, so an app switched off meanwhile is not filled again from an older list. */
let turn: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
  const next = turn.then(work, work);
  turn = next.catch(() => {});
  return next;
};

const found = async (invoke: TauriInvoke, brand: Awaited<ReturnType<typeof kit>>): Promise<CreativeApp[]> =>
  parseCreativeApps(await invoke('creative_apps_detect', { brand }));

/** Set while an app is switched on, so a start without one never loads this module. */
const FOLLOW_KEY = 'lolly-creative-apps';
const remember = (on: boolean): void => {
  try { if (on) localStorage.setItem(FOLLOW_KEY, '1'); else localStorage.removeItem(FOLLOW_KEY); } catch { /* storage unavailable: Settings still works */ }
};

export const addToCreativeApp = (invoke: TauriInvoke, appId: string, palette: BrandPalette): Promise<void> => inTurn(async () => {
  await invoke('creative_app_add', { appId, brand: await kit(palette), update: false });
  remember(true);
});

export const removeFromCreativeApp = (invoke: TauriInvoke, appId: string): Promise<void> => inTurn(async () => {
  await invoke('creative_app_remove', { appId });
});

const isDue = (app: CreativeApp): boolean => app.follows && (app.state === 'none' || app.state === 'older');

/** `done` is false when an app could not be written, or the logos could not be read. */
const bringUpToDate = (invoke: TauriInvoke, palette: BrandPalette): Promise<{ apps: CreativeApp[]; done: boolean }> => inTurn(async () => {
  // One reading for the whole run, so what is reported is what was written.
  const brand = await kit(palette);
  const apps = await found(invoke, brand);
  for (const app of apps.filter(isDue)) {
    await invoke('creative_app_add', { appId: app.id, brand, update: true }).then(() => { app.state = 'current'; }, () => { /* shown as it is, and tried again next time */ });
  }
  remember(apps.some(app => app.follows));
  return { apps, done: !brand.keepSymbols && !apps.some(isDue) };
});

/**
 * Bring each switched-on app up to date and answer the list as it is now. A file the
 * person changed or deleted stays that way.
 */
export const updateCreativeApps = async (invoke: TauriInvoke, palette: BrandPalette): Promise<CreativeApp[]> => (await bringUpToDate(invoke, palette)).apps;

/** What the files are made from, read cheaply: a change here is the reason to write again. */
async function brandMark(host: HostV1, palette: BrandPalette): Promise<string> {
  const [library, ...own] = await Promise.all([
    host.assets.query({ type: 'vector' }),
    // The person's own logos, wherever a design system keeps them.
    ...([['user/ds/', 'user/ds0'], ['user/logo/', 'user/logo0']] as const).map(ids => (host as SymbolHost).assets._exportUserAssets(ids)),
  ]);
  const logos = own.flat().filter(row => designMaterialOf(row.id)?.kind === 'logo');
  return [
    palette.slug, palette.gpl, ...library.map(ref => `${ref.id}@${ref.version ?? ''}`),
    ...await Promise.all(logos.map(async row => `${row.id} ${row.trashedAt ? '' : await row.blob?.text()}`)),
  ].join('\n');
}

let keeping = false;
/**
 * Keep switched-on apps current. The files are written when Lolly loses focus, which is
 * the moment before the person looks at the other app, and only when the brand changed.
 */
export function keepCreativeApps(host: HostV1, invoke: TauriInvoke): void {
  if (keeping || typeof window === 'undefined') return;
  keeping = true;
  let busy = false;
  let last = '';
  const run = async (): Promise<void> => {
    if (busy || !localStorage.getItem(FOLLOW_KEY)) return;
    busy = true;
    try {
      const palette = await brandPalette(host);
      if (!palette) return;
      const now = await brandMark(host, palette);
      if (now === last) return;
      // Forgotten first: a run that half worked is tried again, whatever the brand is by then.
      last = '';
      if ((await bringUpToDate(invoke, palette)).done) last = now;
    } catch { /* the next change of window tries again */ } finally { busy = false; }
  };
  window.addEventListener('blur', () => void run());
  void run();
}
