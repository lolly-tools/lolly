// SPDX-License-Identifier: MPL-2.0
// One row per font family, ordered by share of the text, with system faces last (plan 380 M6).

import type { PdfNode } from '../../../../engine/src/pdf-map.ts';
import type { EmbeddedFont } from '../pdf-unpack.ts';

const WEIGHT_WORDS: Readonly<Record<string, true>> = {
  thin: true, hairline: true, extralight: true, ultralight: true, extlight: true,
  light: true, semilight: true, demilight: true, regular: true, normal: true,
  book: true, plain: true, medium: true, semibold: true, demibold: true,
  semi: true, demi: true, bold: true, extrabold: true, ultrabold: true,
  black: true, heavy: true, ultra: true, ultrablack: true, extrablack: true,
  fat: true, poster: true,
};

const MODIFIERS = new Set(['extra', 'ultra', 'semi', 'demi', 'ext']);
const ITALICS = new Set(['italic', 'italics', 'ital', 'it', 'oblique', 'obl']);
const WIDTHS: Readonly<Record<string, string>> = {
  condensed: 'Condensed', cond: 'Condensed', cnd: 'Condensed',
  semicondensed: 'SemiCondensed', extracondensed: 'ExtraCondensed',
  ultracondensed: 'UltraCondensed', narrow: 'Narrow', compressed: 'Compressed',
};
const NOISE = new Set(['mt', 'ps', 'psmt', 'variable', 'vf', 'var']);
const FONT_EXT_RE = /\.(?:ttf|otf|woff2?|eot|pfb|pfa|cff|ttc)$/i;
const SUBSET_PREFIX_RE = /^[A-Z]{6}\+/;
const NUMERIC_WEIGHT_RE = /^(?:[1-9]00|1000)$/;

const SYSTEM_FAMILIES = new Set([
  'arial', 'arial narrow', 'arial unicode', 'arial unicode ms',
  'aptos', 'aptos display', 'book antiqua', 'calibri', 'cambria',
  'consolas', 'courier', 'courier new', 'garamond', 'georgia',
  'helvetica', 'helvetica neue', 'lucida console', 'lucida grande',
  'lucida sans', 'monaco', 'ms sans serif', 'san francisco', 'segoe ui',
  'sf pro', 'sf pro display', 'sf pro text', 'symbol', 'tahoma',
  'times', 'times new roman', 'trebuchet ms', 'verdana',
  'webdings', 'wingdings', 'zapf dingbats', 'zapfdingbats',
]);

function tokenize(raw: string): string[] {
  let s = String(raw ?? '').normalize('NFKC').trim();
  s = s.replace(/^["'“‘]+|["'”’]+$/g, '').trim();
  s = s.replace(FONT_EXT_RE, '').replace(SUBSET_PREFIX_RE, '');
  s = s.replace(/[_+.]+/g, ' ').replace(/[-‐–]+/g, ' ');
  s = s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  s = s.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  s = s.replace(/([a-z])(\d)/g, '$1 $2');
  return s.split(/\s+/).filter(Boolean);
}

const spell = (token: string): string =>
  /[A-Z]/.test(token) ? token : token.charAt(0).toUpperCase() + token.slice(1);

/** Strip subset prefixes, style words and foundry noise from a font name. */
export function unpackFontFamily(raw: string): string {
  const first = String(raw ?? '').split(',')[0] ?? '';
  const tokens = tokenize(first);
  if (!tokens.length) return '';
  const familyWords: string[] = [];
  const consumed: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const key = token.toLowerCase();
    if (MODIFIERS.has(key) && i + 1 < tokens.length) {
      const joined = key + tokens[i + 1]!.toLowerCase();
      if (Object.hasOwn(WEIGHT_WORDS, joined)) {
        consumed.push(token, tokens[i + 1]!);
        i++;
        continue;
      }
      if (Object.hasOwn(WIDTHS, joined)) {
        familyWords.push(WIDTHS[joined]!);
        i++;
        continue;
      }
    }
    if (Object.hasOwn(WEIGHT_WORDS, key) || NUMERIC_WEIGHT_RE.test(key) || ITALICS.has(key) || NOISE.has(key)) {
      consumed.push(token);
      continue;
    }
    if (Object.hasOwn(WIDTHS, key)) {
      familyWords.push(WIDTHS[key]!);
      continue;
    }
    familyWords.push(token);
  }
  const kept = familyWords.length ? familyWords : consumed;
  return kept.map(spell).join(' ');
}

/** True for common OS, office and PDF standard faces that sort after brand faces. */
export function isSystemFont(family: string): boolean {
  const clean = unpackFontFamily(family).replace(/\s+/g, ' ').trim().toLowerCase();
  if (!clean) return false;
  if (SYSTEM_FAMILIES.has(clean)) return true;
  if (clean === 'times roman') return true;
  return false;
}

/** Count non-whitespace characters per normalized family across interpreted PDF nodes. */
export function addNodeFontChars(nodes: readonly PdfNode[], counts: Map<string, number>): void {
  for (const n of nodes) {
    if (n?.kind !== 'text' || typeof n.text !== 'string') continue;
    const chars = n.text.replace(/\s+/g, '').length;
    if (!chars) continue;
    const fam = unpackFontFamily(n.fontFamily ?? '');
    if (!fam) continue;
    const key = fam.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + chars);
  }
}

function betterProgram(next: EmbeddedFont, cur: EmbeddedFont): boolean {
  if (next.installable !== cur.installable) return next.installable;
  const nextHasBytes = next.bytes.length > 0;
  const curHasBytes = cur.bytes.length > 0;
  if (nextHasBytes !== curHasBytes) return nextHasBytes;
  if (next.subset !== cur.subset) return !next.subset;
  return next.bytes.length > cur.bytes.length;
}

/**
 * Fold font programs to one row per family, ordered by share of the text with
 * system faces last. Keeps the best installable/non-subset program for each family.
 */
export function groupFontsByFamily(
  fonts: readonly EmbeddedFont[],
  charCounts: ReadonlyMap<string, number> = new Map(),
): EmbeddedFont[] {
  interface Bucket {
    family: string;
    rep: EmbeddedFont;
    anyFull: boolean;
    anyEmbedded: boolean;
    anyInstallable: boolean;
  }
  const byFamily = new Map<string, Bucket>();
  for (const f of fonts) {
    const family = unpackFontFamily(f.family || f.name) || f.family || f.name;
    if (!family) continue;
    const key = family.toLowerCase();
    const embedded = f.bytes.length > 0;
    const full = embedded && !f.subset;
    const existing = byFamily.get(key);
    if (!existing) {
      byFamily.set(key, {
        family,
        rep: f,
        anyFull: full,
        anyEmbedded: embedded,
        anyInstallable: f.installable,
      });
      continue;
    }
    if (betterProgram(f, existing.rep)) existing.rep = f;
    existing.anyFull ||= full;
    existing.anyEmbedded ||= embedded;
    existing.anyInstallable ||= f.installable;
  }

  let totalChars = 0;
  for (const n of charCounts.values()) totalChars += n;

  const rows: EmbeddedFont[] = [];
  for (const [key, b] of byFamily) {
    const chars = charCounts.get(key) ?? 0;
    const share = totalChars > 0 ? Math.round((chars / totalChars) * 100) / 100 : 0;
    const system = isSystemFont(b.family);
    rows.push({
      ...b.rep,
      family: b.family,
      subset: b.anyEmbedded ? !b.anyFull : false,
      installable: b.anyInstallable,
      share,
      system,
    });
  }

  rows.sort((a, b) => {
    const sysDiff = Number(Boolean(a.system)) - Number(Boolean(b.system));
    if (sysDiff !== 0) return sysDiff;
    const shareDiff = (b.share ?? 0) - (a.share ?? 0);
    if (shareDiff !== 0) return shareDiff;
    return a.family.localeCompare(b.family);
  });

  return rows;
}
