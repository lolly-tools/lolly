// SPDX-License-Identifier: MPL-2.0
/**
 * Typography tokens (`type.style.<id>`) and locale-aware price runs (plan 381 M7).
 *
 * A design system may declare named type styles directly as W3C DTCG `$type: "typography"`
 * tokens under `type.style.<id>`. The eight built-in ids (`title`, `subtitle`, `body`,
 * `caption`, `label`, `quote`, `number`, `attribution`) replace the master's tally; any
 * other id (such as `price` or `standfirst`) is added to the brief's style table.
 *
 * Under `$extensions["com.suse.lolly"]`, a style may state:
 *   - `at`: `{ "width": <px> }`, the artboard width the token's `fontSize` is stated at
 *     (scaled with artboard width `width / at.width`, matching the slide master rule);
 *   - `price`: `{ "symbol"?: { "scale"?, "shift"? }, "minor"?: { "scale"?, "shift"? }, "separator"?: "keep" | "hide" }`.
 *
 * Read field by field: a bad field is dropped and reported at its JSON pointer while the
 * rest stands. `priceRuns` splits an integer minor-unit amount with `Intl.NumberFormat`
 * `formatToParts` into one Design text layer string with `xN` and `sup`/`sub` runs.
 * Pure: no DOM, no storage, no network.
 */
import { CurrencyError, MinorUnitError, type DesignPricePartV1, type DesignPriceRuleV1, type DesignTextStyleV1, type MoneyInput } from '@lolly-tools/core';
import type { TokenResolveOptions } from './bridge/host-v1.ts';
import { formatDesignRuns, type DesignTextRunV1 } from './design-text.ts';
import { canonicalCompositeValue, canonicalTokenType } from './token-composite.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { resolveTokenSelection, tokenSetNames } from './token-selection.ts';
import { aliasPath, colorToHex, createTokenSet, isAlias, typographyFamilies } from './tokens.ts';

type Rec = Record<string, unknown>;
const record = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const pointerKey = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');

/** Maximum declared `type.style.<id>` tokens read from one document. */
export const MAX_TYPE_STYLES = 64;
/** Allowed style id pattern under `type.style.<id>`. */
export const TYPE_STYLE_KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** Minimum and maximum inline run scale factor (`xN`). */
export const RUN_SCALE_MIN = 0.1;
export const RUN_SCALE_MAX = 4;

const MAX_FONT_SIZE_PX = 4096;
const MAX_AT_WIDTH = 100000;

export interface TypeStyleProblem {
  /** JSON pointer to the field that was left out. */
  pointer: string;
  message: string;
}

export interface DeclaredTypeStyleV1 {
  /** The style fields mapped to Design's text style vocabulary (sizes at `atWidth` px, or unscaled when absent). */
  style: DesignTextStyleV1;
  /** The artboard width in px `style.fontSize` is stated at, when `$extensions["com.suse.lolly"].at.width` is given. */
  atWidth?: number;
}

export interface TypeStylesReading {
  state: 'absent' | 'read';
  /** Declared styles by id, in document order. */
  styles: Record<string, DeclaredTypeStyleV1>;
  problems: TypeStyleProblem[];
}

const FONT_SLOTS: Readonly<Record<string, 'sans' | 'display' | 'mono'>> = {
  'font.brand': 'sans',
  'font.display': 'display',
  'font.mono': 'mono',
};

const WEIGHT_WORDS: Readonly<Record<string, string>> = {
  thin: '100',
  hairline: '100',
  'extra-light': '200',
  extralight: '200',
  'ultra-light': '200',
  ultralight: '200',
  light: '300',
  normal: '400',
  regular: '400',
  book: '400',
  medium: '500',
  'semi-bold': '600',
  semibold: '600',
  'demi-bold': '600',
  demibold: '600',
  bold: '700',
  'extra-bold': '800',
  extrabold: '800',
  'ultra-bold': '800',
  ultrabold: '800',
  black: '900',
  heavy: '900',
};

function parseDimensionPx(value: unknown, emBase = 16): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const m = /^\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*(px|pt|rem|em)?\s*$/i.exec(value);
    if (!m?.[1]) return null;
    const n = Number(m[1]);
    if (!Number.isFinite(n)) return null;
    const unit = (m[2] ?? 'px').toLowerCase();
    if (unit === 'px') return n;
    if (unit === 'pt') return n * (4 / 3);
    if (unit === 'rem') return n * 16;
    if (unit === 'em') return n * emBase;
    return null;
  }
  if (record(value) && typeof value.value === 'number' && Number.isFinite(value.value)) {
    const unit = typeof value.unit === 'string' ? value.unit.toLowerCase() : '';
    if (unit === 'px') return value.value;
    if (unit === 'pt') return value.value * (4 / 3);
    if (unit === 'rem') return value.value * 16;
    if (unit === 'em') return value.value * emBase;
  }
  return null;
}

function parseWeight(value: unknown): string | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 900 && value % 100 === 0) {
    return String(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (/^[1-9]00$/.test(trimmed)) return trimmed;
    if (Object.hasOwn(WEIGHT_WORDS, trimmed)) return WEIGHT_WORDS[trimmed]!;
  }
  return null;
}

function parseLineHeight(value: unknown, fontSizePx: number | undefined): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0.5 && value <= 10) {
    return Math.round(value * 1000) / 1000;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) {
      const n = Number(trimmed);
      return Number.isFinite(n) && n >= 0.5 && n <= 10 ? Math.round(n * 1000) / 1000 : null;
    }
    const pct = /^(\d+(?:\.\d*)?|\.\d+)%$/.exec(trimmed);
    if (pct?.[1]) {
      const n = Number(pct[1]) / 100;
      return Number.isFinite(n) && n >= 0.5 && n <= 10 ? Math.round(n * 1000) / 1000 : null;
    }
  }
  if (fontSizePx && fontSizePx > 0) {
    const px = parseDimensionPx(value, fontSizePx);
    if (px !== null && px > 0) {
      const ratio = px / fontSizePx;
      return ratio >= 0.5 && ratio <= 10 ? Math.round(ratio * 1000) / 1000 : null;
    }
  }
  return null;
}

function readPricePart(raw: unknown, at: string, problems: TypeStyleProblem[]): DesignPricePartV1 | undefined {
  if (!record(raw)) {
    problems.push({ pointer: at, message: 'A price part takes scale and/or shift. This field is left out.' });
    return undefined;
  }
  const out: DesignPricePartV1 = {};
  if (raw.scale !== undefined) {
    if (typeof raw.scale === 'number' && Number.isFinite(raw.scale) && raw.scale >= RUN_SCALE_MIN && raw.scale <= RUN_SCALE_MAX) {
      out.scale = raw.scale;
    } else {
      problems.push({ pointer: `${at}/scale`, message: `Price part scale must be a number from ${RUN_SCALE_MIN} to ${RUN_SCALE_MAX}. This field is left out.` });
    }
  }
  if (raw.shift !== undefined) {
    if (raw.shift === 'sup' || raw.shift === 'sub') out.shift = raw.shift;
    else problems.push({ pointer: `${at}/shift`, message: 'Price part shift takes "sup" or "sub". This field is left out.' });
  }
  for (const key of Object.keys(raw)) {
    if (key !== 'scale' && key !== 'shift') {
      problems.push({ pointer: `${at}/${pointerKey(key)}`, message: 'A price part takes scale and shift only. This field is left out.' });
    }
  }
  return out.scale !== undefined || out.shift !== undefined ? out : undefined;
}

function readPriceRule(raw: unknown, at: string, problems: TypeStyleProblem[]): DesignPriceRuleV1 | undefined {
  if (!record(raw)) {
    problems.push({ pointer: at, message: 'A price rule takes symbol, minor and separator. This field is left out.' });
    return undefined;
  }
  const out: DesignPriceRuleV1 = {};
  if (raw.symbol !== undefined) {
    const sym = readPricePart(raw.symbol, `${at}/symbol`, problems);
    if (sym) out.symbol = sym;
  }
  if (raw.minor !== undefined) {
    const min = readPricePart(raw.minor, `${at}/minor`, problems);
    if (min) out.minor = min;
  }
  if (raw.separator !== undefined) {
    if (raw.separator === 'keep' || raw.separator === 'hide') out.separator = raw.separator;
    else problems.push({ pointer: `${at}/separator`, message: 'Price separator takes "keep" or "hide". This field is left out.' });
  }
  for (const key of Object.keys(raw)) {
    if (key !== 'symbol' && key !== 'minor' && key !== 'separator') {
      problems.push({ pointer: `${at}/${pointerKey(key)}`, message: 'A price rule takes symbol, minor and separator only. This field is left out.' });
    }
  }
  return out.symbol !== undefined || out.minor !== undefined || out.separator !== undefined ? out : undefined;
}

interface RawTypeStyleToken {
  path: string;
  id: string;
  location: string;
  type: string | null;
  authored: unknown;
  extensions: Rec | null;
}

/** Collect active `type.style.*` tokens with their JSON pointer locations. */
function collectRawTypeStyles(doc: unknown, opts: TokenResolveOptions): RawTypeStyleToken[] {
  if (!record(doc)) return [];
  const byPath = new Map<string, RawTypeStyleToken>();
  const budget = { nodes: 0 };
  const walk = (node: unknown, inheritedType: string | null, prefix: string, location: string, depth: number): void => {
    if (!record(node) || depth > 48) return;
    const groupType = typeof node.$type === 'string' ? node.$type : inheritedType;
    for (const [key, child] of Object.entries(node)) {
      if (++budget.nodes > 20000) return;
      if (key.startsWith('$') || !record(child)) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      const loc = `${location}/${pointerKey(key)}`;
      if ('$value' in child) {
        if (path.startsWith('type.style.')) {
          byPath.set(path, {
            path,
            id: path.slice('type.style.'.length),
            location: loc,
            type: canonicalTokenType(typeof child.$type === 'string' ? child.$type : groupType),
            authored: child.$value,
            extensions: record(child.$extensions) ? child.$extensions : null,
          });
        }
      } else {
        walk(child, groupType, path, loc, depth + 1);
      }
    }
  };
  if (tokenSetNames(doc)) {
    for (const setName of resolveTokenSelection(doc, opts).sets) {
      const node = doc[setName];
      if (record(node)) walk(node, typeof node.$type === 'string' ? node.$type : null, '', `/${pointerKey(setName)}`, 0);
    }
  } else {
    walk(doc, typeof doc.$type === 'string' ? doc.$type : null, '', '', 0);
  }
  return [...byPath.values()];
}

/**
 * Read declared `type.style.<id>` typography tokens from a DTCG document.
 *
 * Bad fields are dropped individually and reported at their JSON pointers; the remaining
 * valid fields stand. Returns `state: 'absent'` when the document declares no `type.style.*`
 * tokens.
 */
export function readTypeStyles(doc: unknown, opts: TokenResolveOptions = {}): TypeStylesReading {
  const rawList = collectRawTypeStyles(doc, opts);
  if (!rawList.length) return { state: 'absent', styles: {}, problems: [] };
  const tokens = createTokenSet(doc, opts);
  const styles: Record<string, DeclaredTypeStyleV1> = {};
  const problems: TypeStyleProblem[] = [];

  for (const raw of rawList) {
    if (Object.keys(styles).length >= MAX_TYPE_STYLES) {
      problems.push({ pointer: raw.location, message: `At most ${MAX_TYPE_STYLES} declared type styles are read. This style is left out.` });
      break;
    }
    if (!TYPE_STYLE_KEY.test(raw.id)) {
      problems.push({ pointer: raw.location, message: `Type style id "${raw.id}" must be lowercase letters, digits and hyphens. This style is left out.` });
      continue;
    }
    if (raw.type !== 'typography') {
      problems.push({ pointer: `${raw.location}/$type`, message: `Type style "${raw.id}" must have $type "typography". This style is left out.` });
      continue;
    }

    const resolvedEntry = tokens.get(raw.path);
    const resolvedVal = resolvedEntry ? canonicalCompositeValue(resolvedEntry.value, 'typography') : undefined;
    const authoredVal = canonicalCompositeValue(raw.authored, 'typography');
    if (!record(resolvedVal)) {
      problems.push({ pointer: `${raw.location}/$value`, message: `Type style "${raw.id}" must hold a typography object. This style is left out.` });
      continue;
    }
    const authoredObj = record(authoredVal) ? authoredVal : {};
    const valPtr = `${raw.location}/$value`;
    const style: DesignTextStyleV1 = {};

    // fontFamily: preserve standard Lolly slot aliases ({font.display}, {font.brand}, {font.mono})
    // before falling back to concrete resolved family names.
    if (resolvedVal.fontFamily !== undefined || authoredObj.fontFamily !== undefined) {
      const authoredFont = authoredObj.fontFamily;
      const target = isAlias(authoredFont) ? aliasPath(authoredFont) : null;
      if (target && Object.hasOwn(FONT_SLOTS, target)) {
        style.font = FONT_SLOTS[target]!;
      } else {
        const fams = typographyFamilies(resolvedVal.fontFamily);
        if (fams[0]) style.font = fams[0];
        else problems.push({ pointer: `${valPtr}/fontFamily`, message: 'Font family must be a family name, array or fontFamily alias. This field is left out.' });
      }
    }

    if (resolvedVal.fontSize !== undefined) {
      const px = parseDimensionPx(resolvedVal.fontSize);
      if (px !== null && px > 0 && px <= MAX_FONT_SIZE_PX) style.fontSize = Math.round(px * 100) / 100;
      else problems.push({ pointer: `${valPtr}/fontSize`, message: `Font size must be a positive dimension up to ${MAX_FONT_SIZE_PX}px. This field is left out.` });
    }

    if (resolvedVal.fontWeight !== undefined) {
      const w = parseWeight(resolvedVal.fontWeight);
      if (w) style.weight = w;
      else problems.push({ pointer: `${valPtr}/fontWeight`, message: 'Font weight must be 100 to 900 or a standard weight keyword. This field is left out.' });
    }

    if (resolvedVal.lineHeight !== undefined) {
      const lh = parseLineHeight(resolvedVal.lineHeight, style.fontSize);
      if (lh !== null) style.lineHeight = lh;
      else problems.push({ pointer: `${valPtr}/lineHeight`, message: 'Line height must be a ratio from 0.5 to 10 (or a percentage or dimension). This field is left out.' });
    }

    if (resolvedVal.letterSpacing !== undefined) {
      const px = parseDimensionPx(resolvedVal.letterSpacing, style.fontSize ?? 16);
      if (px !== null && px >= -100 && px <= 400) style.tracking = Math.round(px * 100) / 100;
      else problems.push({ pointer: `${valPtr}/letterSpacing`, message: 'Letter spacing must be a dimension between -100px and 400px. This field is left out.' });
    }

    if (resolvedVal.fontStyle !== undefined) {
      const fs = typeof resolvedVal.fontStyle === 'string' ? resolvedVal.fontStyle.trim().toLowerCase() : '';
      if (fs === 'italic' || fs === 'oblique') style.italic = true;
      else if (fs === 'normal') style.italic = false;
      else problems.push({ pointer: `${valPtr}/fontStyle`, message: 'Font style takes "normal", "italic" or "oblique". This field is left out.' });
    }

    if (resolvedVal.color !== undefined) {
      const rawColor = isAlias(resolvedVal.color) ? tokens.resolve(resolvedVal.color) : resolvedVal.color;
      const hex = colorToHex(rawColor);
      if (hex) style.fg = hex;
      else problems.push({ pointer: `${valPtr}/color`, message: 'Style colour must be a valid colour or colour token alias. This field is left out.' });
    }

    let atWidth: number | undefined;
    const vendorRaw = raw.extensions?.[TOKEN_EXT];
    if (vendorRaw !== undefined) {
      const extPtr = `${raw.location}/$extensions/${pointerKey(TOKEN_EXT)}`;
      if (!record(vendorRaw)) {
        problems.push({ pointer: extPtr, message: 'Vendor extension must be an object. This field is left out.' });
      } else {
        if (vendorRaw.at !== undefined) {
          const atPtr = `${extPtr}/at`;
          if (!record(vendorRaw.at)) {
            problems.push({ pointer: atPtr, message: 'The reference size takes { "width": <px> }. This field is left out.' });
          } else {
            const w = vendorRaw.at.width;
            if (typeof w === 'number' && Number.isFinite(w) && w > 0 && w <= MAX_AT_WIDTH) atWidth = w;
            else problems.push({ pointer: `${atPtr}/width`, message: `Reference width must be a positive number up to ${MAX_AT_WIDTH}. This field is left out.` });
            for (const k of Object.keys(vendorRaw.at)) {
              if (k !== 'width') problems.push({ pointer: `${atPtr}/${pointerKey(k)}`, message: 'The reference size takes width only. This field is left out.' });
            }
          }
        }
        if (vendorRaw.price !== undefined) {
          const price = readPriceRule(vendorRaw.price, `${extPtr}/price`, problems);
          if (price) style.price = price;
        }
      }
    }

    if (Object.keys(style).length > 0) {
      styles[raw.id] = { style, ...(atWidth !== undefined ? { atWidth } : {}) };
    }
  }

  return { state: 'read', styles, problems };
}

// ─── Locale-aware price runs ─────────────────────────────────────────────────

/**
 * Format an integer minor-unit monetary amount into one Design text layer string
 * using `Intl.NumberFormat(...).formatToParts`, applying `rule.symbol`, `rule.minor`,
 * and `rule.separator` as inline `xN` and `sup`/`sub` runs.
 *
 * Example (`en-US`, USD 1299 minor units, `{ symbol: { scale: 0.5, shift: 'sup' }, minor: { scale: 0.5, shift: 'sup' }, separator: 'hide' }`):
 *   `"{x0.5 sup|$}12{x0.5 sup|99}"`
 *
 * Uses the same currency and minor-unit validation rules as `formatMoney`: there is no
 * default currency and no fallback symbol.
 */
export function priceRuns(
  money: MoneyInput,
  ruleOrStyle?: DesignPriceRuleV1 | Pick<DesignTextStyleV1, 'price'> | null,
): string {
  const { minorUnits, currency, locale } = money;
  if (!Number.isSafeInteger(minorUnits)) throw new MinorUnitError(minorUnits);
  if (typeof currency !== 'string' || currency.length === 0) throw new CurrencyError(currency);
  let fmt: Intl.NumberFormat;
  try {
    fmt = new Intl.NumberFormat(locale ?? undefined, { style: 'currency', currency });
  } catch (err) {
    throw new CurrencyError(currency, err);
  }
  const exponent = fmt.resolvedOptions().maximumFractionDigits;
  if (typeof exponent !== 'number') throw new CurrencyError(currency);

  const rule: DesignPriceRuleV1 | undefined = ruleOrStyle && 'price' in ruleOrStyle
    ? ruleOrStyle.price
    : (ruleOrStyle as DesignPriceRuleV1 | undefined) ?? undefined;
  const parts = fmt.formatToParts(minorUnits / 10 ** exponent);
  const runs: DesignTextRunV1[] = [];

  const applyPart = (text: string, part?: DesignPricePartV1): void => {
    if (!text) return;
    const run: DesignTextRunV1 = { text };
    if (part?.scale !== undefined && Number.isFinite(part.scale) && part.scale >= RUN_SCALE_MIN && part.scale <= RUN_SCALE_MAX) {
      run.scale = part.scale;
    }
    if (part?.shift === 'sup' || part?.shift === 'sub') run.shift = part.shift;
    runs.push(run);
  };

  for (const part of parts) {
    if (part.type === 'currency') {
      applyPart(part.value, rule?.symbol);
    } else if (part.type === 'fraction') {
      applyPart(part.value, rule?.minor);
    } else if (part.type === 'decimal') {
      if (rule?.separator !== 'hide') runs.push({ text: part.value });
    } else {
      runs.push({ text: part.value });
    }
  }

  return formatDesignRuns(runs);
}
