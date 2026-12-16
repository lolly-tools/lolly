// SPDX-License-Identifier: MPL-2.0
/**
 * Brand-palette grouping + swatch markup - shared by the Platform view and the Catalog
 * view so both render the swatches identically (and click-to-copy works the same). The
 * source of truth for the colours themselves is palette.ts (PALETTE).
 *
 * The markup keeps the `.plat-swatch*` class contract (global CSS), so a `swatch()` reads
 * the same wherever it's dropped. Copy-to-clipboard is wired by the host view over the
 * `.plat-swatch-chip[data-copy]` buttons.
 *
 * `swatchTile()` is a second, smaller markup factory (component-audit rec 12) for the
 * two SHAPE-ONLY tiles - Design System Setup's editable grid (`.be-swatch`) and the mobile
 * palette sheet's read-only mirror chip (`.stu-chip`) - which show no visible text, only
 * a colour + title/aria-label. It's deliberately separate from `swatch()` above: that one
 * renders a full read-only card (name + hex + CMYK row) and its three call sites
 * (dashboard.ts, assets.ts) are outside this refactor. The palette-wheel dot stays its
 * own thing too - it's geometry (positioned on a hue/lightness disc), not a tile.
 */
import { escape } from '../utils.ts';
import { t, tRaw } from '../i18n.ts';
import { icon } from './icons.ts';
import { swatchInk, SWATCH_INK } from '../brand-vars.ts';
import { describeColor, swatchFace } from '@lolly/engine';
import type { ColorDescription } from '@lolly/engine';
import type { PaletteEntry } from '../palette.ts';
import { hdrSwatchAttr, hdrSwatchStyleVar, widePaintCss, widePaintStyleVar } from './hdr-swatch.ts';

export const isTransparent = (hex: string): boolean => !hex || hex.toLowerCase() === 'transparent';

export const cmykText = (cmyk: PaletteEntry['cmyk']): string =>
  Array.isArray(cmyk) ? `C ${cmyk[0]}  M ${cmyk[1]}  Y ${cmyk[2]}  K ${cmyk[3]}` : 'RGB→CMYK (generic)';

/** A swatch carries a locked print value - a CMYK anchor, a named spot colour,
 *  or both (independent locks; see palette.ts's PaletteEntry doc comment). */
export const isLockedInk = (c: Pick<PaletteEntry, 'cmyk' | 'spot'>): boolean => Array.isArray(c.cmyk) || !!c.spot;

/** The ink readout for a swatch: the spot name when locked to one, plus its
 *  CMYK figures too when a CMYK anchor is ALSO explicitly set (the fallback
 *  used for non-PDF export); a spot-only lock shows just the name (its
 *  print-time CMYK equivalent is derived, not a value the user set); a
 *  CMYK-only lock shows its figures; neither shows the generic RGB→CMYK
 *  fallback note. */
export const inkText = (c: Pick<PaletteEntry, 'cmyk' | 'spot'>): string =>
  c.spot
    ? `Spot · ${c.spot.name}${Array.isArray(c.cmyk) ? ` · ${cmykText(c.cmyk)}` : ''}`
    : cmykText(c.cmyk);

/** One family's tint ramp, e.g. ['Jungle', [Jungle 1, Jungle 2, …]]. */
export type PaletteRamp = [string, PaletteEntry[]];

export interface GroupedPalette {
  brand: PaletteEntry[];
  spectrum: PaletteEntry[];
  ramps: PaletteRamp[];
}

// Split the flat palette into three buckets: the named "brand" colours, the secondary
// "spectrum" palette (tagged group:'spectrum'), and the numbered tint ramps (e.g.
// "Jungle 1".."Jungle 8"), grouped by family in first-seen order. An explicit group that
// names a family (e.g. White → 'Fog') pins a swatch into that ramp; otherwise a trailing
// number in the label decides the family.
export function groupPalette(palette: readonly PaletteEntry[]): GroupedPalette {
  const ramps = new Map<string, PaletteEntry[]>();
  const brand: PaletteEntry[] = [];
  const spectrum: PaletteEntry[] = [];
  const addToRamp = (fam: string, c: PaletteEntry) => {
    if (!ramps.has(fam)) ramps.set(fam, []);
    ramps.get(fam)!.push(c); // just set above when absent, so always present here
  };
  for (const c of palette) {
    if (c.group === 'spectrum') {
      spectrum.push(c);
    } else if (c.group) {
      addToRamp(c.group, c);
    } else {
      const m = /^(.+?)\s+\d+$/.exec(c.label);
      if (m) addToRamp(m[1]!, c); // group 1 (`.+?`) always captures when matched
      else brand.push(c);
    }
  }
  return { brand, spectrum, ramps: [...ramps] };
}

// The token layers a brand keeps for the interface rather than as colours of its
// own: the semantic slots, the document roles, the app chrome and the colourway
// leads. Lolly derives them from the brand's colours (brand-derive.ts) or the brand
// points them back at those colours, so in a colour library they read as clutter.
const ROLE_LAYERS = new Set(['semantic', 'role', 'chrome', 'colourway']);

/** The colours a person put in the brand, and the role colours kept beside them. */
export interface SplitPalette {
  /** Brand, custom (what the brand editor adds), ramp and spectrum colours. */
  core: PaletteEntry[];
  /** The role colours by layer, in first-seen order: a layer's swatches, and the
   *  copies, each under the bucket they were found in. */
  roles: PaletteRamp[];
}

/**
 * Split the palette into its own colours and its role colours. A role colour sits
 * in one of the interface layers, or repeats a colour already listed under the same
 * name: an alias such as lolly-demo's spectrum, which points at its brand greens. A
 * starter swatch has no token and is always the brand's own. A ramp step that shares
 * a brand colour's value keeps its own name ("Jungle 1" beside "Pine"), so it stays.
 */
export function splitPalette(palette: readonly PaletteEntry[]): SplitPalette {
  const core: PaletteEntry[] = [];
  const roles = new Map<string, PaletteEntry[]>();
  const seen = new Set<string>();
  for (const c of palette) {
    const layer = c.token?.path.split('.')[1] ?? '';
    const key = `${c.label.toLowerCase()}\n${c.hex.toLowerCase()}`;
    if (ROLE_LAYERS.has(layer) || seen.has(key)) {
      if (!roles.has(layer)) roles.set(layer, []);
      roles.get(layer)!.push(c);
    } else {
      core.push(c);
      seen.add(key);
    }
  }
  return { core, roles: [...roles] };
}

/**
 * A role colour's row name from its token path, never from its description
 * (which is often a sentence): `color.semantic.on-primary` is On primary and
 * `color.chrome.edge` is Chrome edge. The layer word is kept only where it
 * tells two roles apart, so the semantic and document roles read by their leaf.
 */
export function rolePathName(path: string): string {
  const parts = path.split('.');
  const leaf = parts.at(-1) ?? path, parent = parts.at(-2) ?? '';
  const words = (parent && parent !== 'semantic' && parent !== 'role' && parent !== 'color' ? `${parent} ${leaf}` : leaf).replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The palette in the order a Swatches panel shows it: brand, spectrum, each ramp,
 *  then the role colours layer by layer. A swatch's index here is its place in that
 *  panel, which is what card selection, downloads and paging through details read. */
export function paletteInDisplayOrder(palette: readonly PaletteEntry[]): PaletteEntry[] {
  const { core, roles } = splitPalette(palette);
  const { brand, spectrum, ramps } = groupPalette(core);
  return [...brand, ...spectrum, ...ramps.flatMap(([, cols]) => cols), ...roles.flatMap(([, cols]) => cols)];
}

/** One swatch's colour, read once: the value it was authored as, the value a
 *  sheet leads with, and the description the colour surfaces report from. The
 *  Assets swatch card and its details sheet both paint from this. */
export interface SwatchFacts {
  entry: PaletteEntry;
  /** The colour as authored, or the hex when the token carries no other value. */
  subject: string;
  /** The value to lead with and copy first: the hex while the colour is inside
   *  sRGB (where a hex holds it exactly), the authored value once it is wider. */
  lead: string;
  /** The sRGB hex: what a display without the authored value shows. */
  hex: string;
  /** Null for Transparent, which has no colour to describe. */
  desc: ColorDescription | null;
}

/** True when the browser will paint `value` as a colour. A token value goes into
 *  a style attribute, so anything that is not plainly a colour stays out. */
const paintable = (value: string): boolean =>
  typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || CSS.supports('color', value);

export function swatchFacts(entry: PaletteEntry): SwatchFacts {
  if (isTransparent(entry.hex)) return { entry, subject: 'transparent', lead: 'transparent', hex: 'transparent', desc: null };
  const p3 = entry.token ? swatchFace({ value: entry.hex, css: entry.token.css, faces: entry.token.faces }, 'display-p3') : undefined;
  const css = p3 && p3 !== entry.hex ? p3 : entry.token?.css;
  const authored = css && css.toLowerCase() !== entry.hex.toLowerCase() && paintable(css) ? describeColor(css) : null;
  const desc = authored ?? describeColor(entry.hex);
  const subject = authored ? css! : entry.hex;
  return { entry, subject, lead: !desc || desc.inSrgb ? entry.hex.toUpperCase() : subject, hex: entry.hex, desc };
}

/** Inline `background` twice: the hex for every display, then the authored value
 *  for a display that can show the authored colour, plus `--sw-hdr` when the
 *  colour carries super-white HDR luminance above SDR white. Empty for Transparent,
 *  so the checkerboard under the swatch shows. */
export const swatchFill = (f: SwatchFacts): string =>
  f.desc ? `background:${escape(f.hex)};background:${escape(f.subject)}${hdrSwatchStyleVar(f.subject)}` : '';

/** ` data-hdr-swatch` when `f` has super-white HDR headroom above SDR white, else `''`. */
export const swatchHdrAttr = (f: SwatchFacts): string =>
  f.desc ? hdrSwatchAttr(f.subject) : '';

/** `opts.fav` (host views that wire a favourites overlay, e.g. the Catalog) renders a
 *  star toggle on the card; omit it (or call via `.map(swatch)`, whose index lands here
 *  and is ignored) for the plain read-only card. */
export function swatch(c: PaletteEntry, opts?: { fav?: boolean } | number): string {
  const fav = typeof opts === 'object' && opts ? opts.fav : undefined;
  const measured = isLockedInk(c);
  const trans = isTransparent(c.hex);
  const hdrSrc = trans ? null : (c.token ? swatchFace({ value: c.hex, css: c.token.css, faces: c.token.faces }, 'display-p3') : c.hex);
  const wide = trans ? null : widePaintCss(hdrSrc, c.hex);
  const chipStyle = trans ? '' : `${hdrSwatchAttr(hdrSrc)} style="background:${escape(c.hex)}${wide ? `;background:${escape(wide)}` : ''}${hdrSwatchStyleVar(hdrSrc)}"`;
  // Transparent has no ink at all - a generic RGB→CMYK note would be misleading, so mark
  // it N/A. Locked colours show their exact/spot values; everything else, the generic note.
  const cmykLabel = trans ? 'CMYK N/A' : inkText(c);
  const flag = c.spot
    ? `<span class="plat-chip-flag" title="${escape(`Spot colour: ${c.spot.name}${c.spot.book ? ' · ' + c.spot.book : ''} - its CMYK equivalent is substituted into CMYK PDF exports`)}">SPOT</span>`
    : '<span class="plat-chip-flag" title="Exact CMYK ink values - substituted directly into CMYK PDF exports">CMYK</span>';
  return `
    <div class="plat-swatch${measured ? ' is-measured' : ''}">
      <button type="button" class="plat-swatch-chip${trans ? ' is-transparent' : ''}" ${chipStyle}
              data-copy="${trans ? 'transparent' : escape(c.hex)}"
              aria-label="${escape(c.label)} - ${trans ? 'transparent' : escape(c.hex)} (click to copy)">
        ${measured ? flag : ''}
      </button>
      ${fav === undefined ? '' : `<button type="button" class="plat-swatch-fav${fav ? ' is-on' : ''}" data-fav-swatch="${escape(c.label)}" aria-pressed="${fav}" aria-label="${escape(fav ? t('Remove from favourites') : t('Add to favourites'))}" title="${escape(fav ? t('Remove from favourites') : t('Add to favourites'))}">${icon('star', { size: 13 })}</button>`}
      <span class="plat-swatch-name">${escape(c.label)}</span>
      <code class="plat-swatch-hex">${trans ? 'transparent' : escape(c.hex)}</code>
      <span class="plat-swatch-cmyk${measured || trans ? '' : ' is-generic'}">${cmykLabel}</span>
    </div>`;
}

// ── Shape-only swatch tile (.be-swatch / .stu-chip) - rec 12 ────────────────────

/** Minimal data a shape-only tile needs - a subset any palette source (a
 *  brand-editor `BrandSwatch`, or a scraped-DOM mirror) can supply. */
export interface SwatchTileEntry {
  /** `size:'md'`: the raw swatch name, composed into the accessible label below.
   *  `size:'sm'`: the FULL accessible label already, verbatim - a mirror chip
   *  scrapes it pre-formatted off the tile it mirrors, so it's passed through
   *  as-is rather than re-composed (re-composing would need the raw name and
   *  lock state back out of a locale-formatted string). */
  label: string;
  /** '' or the literal string 'transparent' both render the checkerboard. */
  hex: string;
  /** Optional authored CSS colour (such as an `oklch(170.15% 0 0)` HDR token). */
  css?: string;
  /** Print-locked swatches (CMYK/spot) get `.is-pinned`; `size:'sm'` never sets it
   *  (the mirror doesn't recompute the label, so there's nothing to flag). */
  locked?: boolean;
}

export interface SwatchTileOptions {
  /** 'md' (default) = Design System Setup's interactive grid tile (`.be-swatch`);
   *  'sm' = the mobile palette sheet's read-only mirror chip (`.stu-chip`). */
  size?: 'md' | 'sm';
  /** Grid index, wired as `data-be-tile` (md) / `data-stu-tile` (sm) so click
   *  delegation can look the swatch back up. Always rendered when given, even
   *  as `""` - callers that always expect the attribute rely on that. */
  idx?: number | string;
  /** md only: whether to show the locked/empty state classes. Default true -
   *  Design System Setup's own grid always wants them; a caller reusing the 'md'
   *  shape purely for layout (none currently) can opt out. */
  editable?: boolean;
  /** md only: the role label this tile wears in its corner - the role's own
   *  name, "Primary" (plan 346 change 7; it was a letter, `P`, before).
   *  Decorative and aria-hidden: the role chips and the Roles strip are where
   *  roles are listed and named, and the tile's accessible label is kept
   *  fresh in place by the studio's own recolour paths, which know nothing about
   *  roles. Omit it and the tile is byte-identical to what it always was. The
   *  mark's ink is the tile's own call (swatchTakesDarkInk), so every caller
   *  measures by the one rule. */
  roleGlyph?: string;
}

/** The tile's accessible name - the visible grid is shape-only, so name + hex
 *  live in title/aria-label (and are kept fresh by the in-place recolour paths). */
export function tileLabel(name: string, hex: string, locked: boolean): string {
  const hexPart = hex || t('unset');
  return locked
    ? tRaw('{name} - {hex} (print colour locked)', { name, hex: hexPart })
    : tRaw('{name} - {hex}', { name, hex: hexPart });
}

/** Whether a label on this swatch takes the dark ink (swatchInk, brand-vars.ts).
 *  A tile's markup is built as a string over a checkerboard that follows the theme,
 *  which it cannot see, so a translucent swatch is judged at full strength. */
export function swatchTakesDarkInk(hex: string): boolean {
  return swatchInk(hex) === SWATCH_INK.dark;
}

/** Re-ink a tile's role mark after an in-place recolour (the grid's live paths). */
export function syncRoleMarkInk(tile: Element, hex: string): void {
  tile.querySelector('.be-swatch-role')?.classList.toggle('is-onlight', swatchTakesDarkInk(hex));
}

export function swatchTile(entry: SwatchTileEntry, opts: SwatchTileOptions = {}): string {
  const { size = 'md', idx, editable = true, roleGlyph = '' } = opts;
  const trans = !entry.hex || entry.hex === 'transparent';
  const sw = escape(trans ? 'transparent' : entry.hex);
  const hdrSrc = trans ? null : (entry.css ?? entry.hex);
  const hdrAttr = hdrSwatchAttr(hdrSrc);
  const wideStyle = trans ? '' : `${widePaintStyleVar(hdrSrc, entry.hex)}${hdrSwatchStyleVar(hdrSrc)}`;
  if (size === 'sm') {
    const idxAttr = idx != null ? ` data-stu-tile="${escape(String(idx))}"` : '';
    return `<button type="button" class="stu-chip"${idxAttr}${hdrAttr}
      style="--sw:${sw}${wideStyle}" aria-label="${escape(entry.label)}" title="${escape(entry.label)}"></button>`;
  }
  const label = tileLabel(entry.label, entry.hex, !!entry.locked);
  const idxAttr = idx != null ? ` data-be-tile="${escape(String(idx))}"` : '';
  const stateCls = editable ? `${trans ? ' is-empty' : ''}${entry.locked ? ' is-pinned' : ''}` : '';
  const mark = roleGlyph
    ? `<span class="be-swatch-role${swatchTakesDarkInk(entry.hex) ? ' is-onlight' : ''}" aria-hidden="true">${escape(roleGlyph)}</span>`
    : '';
  return `
    <button type="button" class="be-swatch${stateCls}"${idxAttr}${hdrAttr}
      style="--sw:${sw}${wideStyle}"
      title="${escape(label)}" aria-label="${escape(label)}">
      <span class="be-swatch-chip" aria-hidden="true"></span>${mark}
    </button>`;
}
