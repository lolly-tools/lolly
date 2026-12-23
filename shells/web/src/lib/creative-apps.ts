// SPDX-License-Identifier: MPL-2.0
/**
 * The brand's colours for the creative apps a person already has (plan 443).
 *
 * The desktop app finds those apps and adds a palette to each one's own folder
 * (shells/tauri-desktop/src-tauri/src/creative_apps.rs). Everywhere else, and for apps
 * with no folder of their own to write to, the same colours download as a file the app
 * opens. This module is loaded when the list in Settings opens, never at start-up.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { livePalette } from './live-palette.ts';
import { splitPalette } from './swatches.ts';
import { exportSwatches, paletteEntriesToSwatches } from './swatch-export.ts';
import type { TauriInvoke } from './nearby-boot.ts';

const STATES = ['new-app', 'none', 'current', 'older', 'edited'] as const;
export type CreativeAppState = (typeof STATES)[number];
export interface CreativeApp { id: string; name: string; state: CreativeAppState }

/** The brand's palette, ready to hand to an app. */
export interface BrandPalette {
  /** The design system's name, which the app shows as the palette's name. */
  name: string;
  /** The same name as a file name part. */
  slug: string;
  gpl: string;
  file(kind: PaletteFileKind): Promise<{ blob: Blob; filename: string }>;
}

export type PaletteFileKind = 'gpl' | 'ase' | 'blender';

/** Which apps open which file. App names are not translated. */
export const PALETTE_FILES: ReadonlyArray<{ kind: PaletteFileKind; apps: readonly string[]; ext: string }> = [
  { kind: 'gpl', apps: ['GIMP', 'Inkscape', 'Krita', 'LibreOffice', 'Scribus'], ext: '.gpl' },
  { kind: 'ase', apps: ['Photoshop', 'Illustrator', 'InDesign', 'Affinity'], ext: '.ase' },
  { kind: 'blender', apps: ['Blender'], ext: '.zip' },
];

/** The part of a name a file name can hold; the desktop app accepts nothing else. */
export function brandSlug(name: string): string {
  return name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'brand';
}

/** Null when the design system has no colours to give. */
export async function brandPalette(host: HostV1): Promise<BrandPalette | null> {
  // Asked first, because livePalette answers a system with no colours with a stand-in set.
  if (!(await host.tokens?.colors?.())?.length) return null;
  const [entries, snapshot] = await Promise.all([livePalette(host), host.tokens?.snapshot?.().catch(() => null)]);
  // One line: the name sits on a line of its own in the file.
  const name = (snapshot?.system?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Lolly';
  const swatches = paletteEntriesToSwatches(splitPalette(entries).core);
  const gpl = await exportSwatches(swatches, 'gpl', name).blob.text();
  const slug = brandSlug(name);
  return {
    name, slug, gpl,
    file: async (kind) => {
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
    const { id, name, state } = raw as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(id) || typeof name !== 'string' || !STATES.includes(state as CreativeAppState)) return [];
    return [{ id, name: name.slice(0, 80), state: state as CreativeAppState }];
  });
}

export const detectCreativeApps = async (invoke: TauriInvoke, palette: BrandPalette): Promise<CreativeApp[]> =>
  parseCreativeApps(await invoke('creative_apps_detect', { slug: palette.slug, palette: palette.gpl }));

export const addToCreativeApp = async (invoke: TauriInvoke, appId: string, palette: BrandPalette): Promise<void> => {
  await invoke('creative_app_add', { appId, slug: palette.slug, palette: palette.gpl });
};

export const removeFromCreativeApp = async (invoke: TauriInvoke, appId: string, palette: BrandPalette): Promise<void> => {
  await invoke('creative_app_remove', { appId, slug: palette.slug });
};
