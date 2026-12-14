// SPDX-License-Identifier: MPL-2.0
/** Inspect one admitted set and prepare its artwork only when requested. */
import type { EmojiAPI } from '@lolly-tools/core/host-v1';
import type {
  EmojiGlyphV1,
  EmojiPackPinV1,
  EmojiPaletteEntryV1,
  EmojiTreatmentV1,
} from '@lolly-tools/core/emoji-v1';
import { inspectEmojiPack, readEmojiPack } from '../../../../engine/src/emoji-pack.ts';
import {
  emojiSvgMarkup,
  inkPreparedEmojiSvg,
  prepareEmojiSvg,
  recolorPreparedEmojiSvg,
  type EmojiXmlParser,
  type PreparedEmojiSvg,
} from '../../../../engine/src/emoji-svg.ts';
import { applyEmojiTreatment, expandEmojiHex } from '../../../../engine/src/emoji-treatment.ts';
import { emojiCategoryFor, emojiCategoryOfValue, type EmojiCategoryId } from './emoji-categories.ts';

export interface EmojiSetEntry {
  glyph: EmojiGlyphV1;
  key: string;
  text: string;
  kind: 'emoji' | 'tones' | 'custom';
  search: string;
  /** Set once the category dataset has loaded (lib/emoji-categories.ts); null for
   *  a custom symbol, and undefined while the lookup is still in flight. */
  category?: EmojiCategoryId | null;
}

export interface EmojiRenderStyle {
  mode: 'original' | 'brand' | 'mono';
  /** 0 to 10000 basis points when mode is 'brand' (default 6500). */
  strengthBps?: number;
  /** Hex colour ('#rrggbb') when mode is 'mono', or null for automatic ink. */
  monoHex?: string | null;
  /** Brand palette used when mode is 'brand'. */
  palette?: readonly EmojiPaletteEntryV1[];
}

export function normalizeEmojiStyleKey(style?: EmojiRenderStyle): string {
  if (!style || style.mode === 'original') return 'original';
  if (style.mode === 'mono') {
    const hex = style.monoHex ? expandEmojiHex(style.monoHex) : null;
    return hex ? `mono:${hex}` : 'original';
  }
  const bps = Math.max(0, Math.min(10000, Math.round(style.strengthBps ?? 6500)));
  const pal = (style.palette ?? [])
    .map(entry => `${entry.id}:${expandEmojiHex(entry.hex) ?? ''}`)
    .filter(item => !item.endsWith(':'))
    .join(',');
  return !bps || !pal ? 'original' : `brand:${bps}:${pal}`;
}

export function emojiSetEntries(glyphs: readonly EmojiGlyphV1[]): EmojiSetEntry[] {
  return glyphs.map(glyph => {
    const unicode = glyph.meaning.kind === 'unicode';
    const key = glyph.meaning.kind === 'unicode' ? glyph.meaning.key : glyph.meaning.id;
    const text = unicode ? String.fromCodePoint(...key.split('-').map(hex => Number.parseInt(hex, 16))) : '';
    const codes = unicode ? key.split('-').map(hex => `U+${hex}`).join(' ') : key;
    return {
      glyph, key, text,
      kind: !unicode ? 'custom' : /(?:^|-)1f3f[b-f](?:-|$)/.test(key) ? 'tones' : 'emoji',
      search: `${glyph.label} ${key} ${codes} ${text}`.toLowerCase(),
    };
  });
}

/** Assign each entry its Unicode category from a loaded lookup. Custom symbols are
 *  not in the dataset and settle on null, which is what takes them out of every
 *  category filter without taking them out of `all`. */
export function applyEmojiCategories(
  entries: readonly EmojiSetEntry[],
  lookup: ReadonlyMap<string, EmojiCategoryId>,
): void {
  for (const entry of entries) {
    entry.category = entry.kind === 'custom' ? null : emojiCategoryFor(entry.key, lookup);
  }
}

/**
 * `kind` is one filter value covering two axes: the glyph kinds ('all', 'emoji',
 * 'tones', 'custom') and, as `group:<id>`, one of the nine Unicode categories.
 * They share a control because they are alternative ways to narrow the same list,
 * and an unknown value narrows to nothing rather than quietly meaning 'all'.
 */
export function filterEmojiSet(entries: readonly EmojiSetEntry[], query: string, kind: string): EmojiSetEntry[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const category = emojiCategoryOfValue(kind);
  const matchesKind = (entry: EmojiSetEntry): boolean =>
    category ? entry.category === category : kind === 'all' || entry.kind === kind;
  return entries.filter(entry => matchesKind(entry) && terms.every(term => entry.search.includes(term)));
}

/** One glyph's prepared artwork, in both the forms a surface can draw it in. */
export interface EmojiSetArt {
  /** Blob URL of the prepared SVG - for an `<img>`, which is cheap and isolated. */
  url: string;
  /**
   * The same SVG as markup, set ONLY for a single-ink glyph, whose black paints
   * the engine has bound to `currentColor` (`inkPreparedEmojiSvg`) or a direct ink hex.
   * Inline `<svg>` rendering lets monochrome sets follow light/dark themes or custom ink.
   */
  ink: string | null;
}

export interface EmojiSetArtwork {
  entries: EmojiSetEntry[];
  art(entry: EmojiSetEntry, style?: EmojiRenderStyle): Promise<EmojiSetArt | null>;
  url(entry: EmojiSetEntry, style?: EmojiRenderStyle): Promise<string | null>;
  svgMarkup(entry: EmojiSetEntry, style?: EmojiRenderStyle): Promise<string | null>;
  previewMarkup(entry: EmojiSetEntry, treatment: EmojiTreatmentV1, scope: string): Promise<string | null>;
  isSingleInkSet(): Promise<boolean>;
  destroy(): void;
}

interface RawGlyphRecord {
  prepared: PreparedEmojiSvg;
  inked: PreparedEmojiSvg;
  singleInk: boolean;
}

export async function loadEmojiSet(api: EmojiAPI | undefined, pin: EmojiPackPinV1): Promise<EmojiSetArtwork> {
  const bytes = await api?.manifest(pin);
  if (!api || !bytes) throw new Error('Emoji set unavailable.');
  const admitted = await readEmojiPack(bytes, pin);
  if (!admitted.ok) throw new Error(admitted.issue.message);
  const manifest = inspectEmojiPack(admitted.pack);
  if (!manifest) throw new Error('Emoji set unavailable.');
  const entries = emojiSetEntries(manifest.glyphs);
  const urls = new Set<string>();
  const rawCache = new Map<string, Promise<RawGlyphRecord | null>>();
  const artCache = new Map<string, Promise<EmojiSetArt | null>>();
  let stopped = false;

  const loadRaw = (entry: EmojiSetEntry): Promise<RawGlyphRecord | null> => {
    if (stopped) return Promise.resolve(null);
    let pending = rawCache.get(entry.key);
    if (!pending) {
      pending = (async () => {
        const artwork = await api.artwork(pin, entry.glyph.asset);
        if (stopped || !artwork) return null;
        const result = await prepareEmojiSvg(admitted.pack, entry.glyph.meaning, artwork, api.parseXml as EmojiXmlParser);
        if (stopped || !result.ok) return null;
        const inked = await inkPreparedEmojiSvg(result.svg);
        if (stopped) return null;
        return { prepared: result.svg, inked, singleInk: inked !== result.svg };
      })().catch(() => null);
      rawCache.set(entry.key, pending);
    }
    return pending;
  };

  const resolveStyledSvg = async (
    raw: RawGlyphRecord,
    entry: EmojiSetEntry,
    style: EmojiRenderStyle | undefined,
    forStandaloneDownload: boolean,
  ): Promise<{ svg: PreparedEmojiSvg; inlineInk: boolean }> => {
    if (!style || style.mode === 'original') {
      return {
        svg: forStandaloneDownload && raw.singleInk ? raw.prepared : raw.inked,
        inlineInk: raw.singleInk,
      };
    }
    if (style.mode === 'mono') {
      const hex = style.monoHex ? expandEmojiHex(style.monoHex) : null;
      if (!hex) {
        return {
          svg: forStandaloneDownload && raw.singleInk ? raw.prepared : raw.inked,
          inlineInk: raw.singleInk,
        };
      }
      if (raw.singleInk) {
        const recoloured = await recolorPreparedEmojiSvg(raw.prepared, () => hex, 'Recoloured single-ink emoji.');
        return { svg: recoloured, inlineInk: true };
      }
      const { svg } = await applyEmojiTreatment(
        raw.prepared,
        { mode: 'mono', strengthBps: 10000, palette: [{ id: 'mono', hex }], recipe: 'emoji-treatment-v1' },
        entry.glyph.meaning,
      );
      return { svg, inlineInk: false };
    }
    const bps = Math.max(0, Math.min(10000, Math.round(style.strengthBps ?? 6500)));
    const palette: EmojiPaletteEntryV1[] = (style.palette ?? [])
      .map(item => ({ id: item.id, hex: expandEmojiHex(item.hex) ?? '' }))
      .filter(item => Boolean(item.hex));
    if (!bps || !palette.length) {
      return {
        svg: forStandaloneDownload && raw.singleInk ? raw.prepared : raw.inked,
        inlineInk: raw.singleInk,
      };
    }
    if (raw.singleInk) {
      const recoloured = await recolorPreparedEmojiSvg(raw.prepared, () => palette[0]!.hex, 'Recoloured single-ink emoji.');
      return { svg: recoloured, inlineInk: true };
    }
    const treatment: EmojiTreatmentV1 = bps >= 10000
      ? { mode: 'snap', strengthBps: 10000, palette, recipe: 'emoji-treatment-v1' }
      : { mode: 'influence', strengthBps: bps, palette, recipe: 'emoji-treatment-v1' };
    const { svg } = await applyEmojiTreatment(raw.prepared, treatment, entry.glyph.meaning);
    return { svg, inlineInk: false };
  };

  const art = (entry: EmojiSetEntry, style?: EmojiRenderStyle): Promise<EmojiSetArt | null> => {
    if (stopped) return Promise.resolve(null);
    const cacheKey = `${entry.key}::${normalizeEmojiStyleKey(style)}`;
    let pending = artCache.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const raw = await loadRaw(entry);
        if (stopped || !raw) return null;
        const resolved = await resolveStyledSvg(raw, entry, style, false);
        if (stopped) return null;
        const markup = emojiSvgMarkup(resolved.svg);
        const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
        urls.add(url);
        return { url, ink: resolved.inlineInk ? markup : null };
      })().catch(() => null);
      artCache.set(cacheKey, pending);
    }
    return pending;
  };

  return {
    entries,
    art,
    async url(entry, style) {
      return (await art(entry, style))?.url ?? null;
    },
    async svgMarkup(entry, style) {
      if (stopped) return null;
      const raw = await loadRaw(entry);
      if (stopped || !raw) return null;
      const resolved = await resolveStyledSvg(raw, entry, style, true);
      if (stopped) return null;
      return emojiSvgMarkup(resolved.svg);
    },
    async previewMarkup(entry, treatment, scope) {
      const raw = await loadRaw(entry);
      if (!raw || stopped) return null;
      const svg = treatment.mode === 'original' ? raw.inked : (await applyEmojiTreatment(raw.prepared, treatment, entry.glyph.meaning)).svg;
      return emojiSvgMarkup(svg, scope);
    },
    async isSingleInkSet() {
      if (stopped || !entries.length) return false;
      const raw = await loadRaw(entries[0]!);
      return Boolean(raw?.singleInk);
    },
    destroy() {
      stopped = true;
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
      artCache.clear();
      rawCache.clear();
    },
  };
}
