// SPDX-License-Identifier: MPL-2.0
/**
 * Design tokens: a platform-agnostic DTCG model.
 *
 * This is the engine's single source of truth for *token semantics*, the way
 * inputs.js owns input semantics and units.js owns physical units. It parses a
 * W3C Design Tokens (DTCG) document (the format Penpot imports/exports) and
 * resolves it into a flat lookup that shells and tools consume. It knows DTCG and
 * nothing else: no DOM, no storage, no SUSE. The brand *content* (the actual
 * token values) lives in the catalog as a `tokens` asset; this is only the engine
 * that interprets it.
 *
 * What it understands (the subset Penpot/Tokens-Studio interop needs):
 *   - `$value` / `$type` / `$description` / `$extensions` on tokens.
 *   - Groups (objects without `$value`) with `$type` inherited by descendants.
 *   - `{dotted.path}` aliases between tokens, including chains (cycle-safe).
 *   - `$themes` + `$metadata.tokenSetOrder`: top-level keys are *sets*, a theme
 *     selects + orders sets, later sets override earlier (Tokens-Studio layering).
 *     A document with no `$themes` is treated as one implicit set (paths keep
 *     their `color.brand.x` shape; there is no set prefix).
 *
 * Colour values: read every form Penpot can emit (hex, rgb/rgba, hsl/hsla,
 * oklch/lch, the lolly-start brand-token format, and the DTCG colour
 * *object*), normalise to a hex string for the rest of the app (which already
 * speaks `#rrggbb` / `#rrggbbaa` / `transparent`). CMYK print anchors ride in
 * `$extensions` under the SUSE vendor key. DTCG reserves `$extensions` for
 * exactly this, and Penpot round-trips it untouched.
 */

import type { TokenSet, TokenEntry, ColorSwatch, SpotColor, TokenResolveOptions, TokenAxisKind } from './bridge/host-v1.ts';
import { parseOklch, oklchToHex } from './brand-derive.ts';
import { colorCss } from './color-face.ts';
import { parseColor, colorToHexString } from './css-color.ts';
import { readFaces } from './color-faces.ts';
import { tokenSetNames, resolveTokenSelection } from './token-selection.ts';
import { readTokenAxes } from './token-axes.ts';
import { TOKEN_COMPOSITE_FIELDS, compositeElementType, canonicalTokenType, canonicalCompositeValue } from './token-composite.ts';

// Vendor extension namespace for Lolly-specific token metadata (CMYK anchors, swatch
// grouping hints). Defined in its own leaf module so a boot-path importer can take it
// without dragging this module's colour code onto the first-paint graph - see
// token-ext.ts for why that matters - and re-exported here so callers of the tokens
// module are unaffected.
export { TOKEN_EXT } from './token-ext.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { isTokenMath, readTokenMath, type TokenMathReason } from './token-math.ts';

const ALIAS_RE = /^\{([^{}]+)\}$/;

// A DTCG document arrives as untrusted JSON; everything is narrowed on read.
type UnknownRecord = Record<string, unknown>;
const isRecord = (v: unknown): v is UnknownRecord =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const isNumberArray = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every(n => typeof n === 'number');
const isSpotColor = (v: unknown): v is SpotColor => {
  if (!isRecord(v) || typeof v.name !== 'string') return false;
  return v.book === undefined || typeof v.book === 'string';
};
/**
 * A spot lock read off `$extensions`, or null when there isn't a usable one.
 *
 * `finish` is validated as a PLAIN STRING, never against `FinishKind`'s members:
 * the union is deliberately open (a brand declares its own finishes on its own
 * tokens), so a finish this build has never heard of must degrade to "a process
 * I can't render" rather than invalidate the ink.
 *
 * A `finish` that is not a string at all (a number, an object, a null out of a
 * hand-edited doc) drops JUST THAT FIELD. This is total-function tolerance, the same
 * way every other reader in this file degrades: rejecting the whole spot would
 * also lose `name`, the one field every consumer, including the PDF
 * /Separation emitter, actually needs. The ordinary paths (no finish, or a
 * string one) return the stored object BY REFERENCE exactly as before, so any
 * other extension a brand carries on its spot object still passes through
 * untouched.
 */
export const readSpotColor = (v: unknown): SpotColor | null => {
  if (!isSpotColor(v)) return null;
  if (v.finish === undefined || typeof v.finish === 'string') return v;
  const { finish: _malformed, ...rest } = v as SpotColor & UnknownRecord;
  return rest as SpotColor;
};

/**
 * A token-backed input value: a reference plus the value it last resolved to.
 * The reference keeps the value canonical (a token edit propagates everywhere);
 * the cached `value` is the graceful fallback when the token is gone on this
 * device.
 */
export interface TokenValue {
  ref: string;
  value?: unknown;
}

/** A whole-value DTCG alias string like `"{color.brand.jungle}"`. */
export type AliasRef = `{${string}}`;

/** True when `v` is a whole-value DTCG alias string like `"{color.brand.jungle}"`. */
export function isAlias(v: unknown): v is AliasRef {
  return typeof v === 'string' && ALIAS_RE.test(v.trim());
}

/** The dotted path inside an alias string, or null if `v` isn't an alias. */
export function aliasPath(v: unknown): string | null {
  const m = ALIAS_RE.exec(String(v).trim());
  return m ? (m[1] ?? null) : null;
}

/** True when `v` is a token-backed input value (see {@link TokenValue}). */
export function isTokenValue(v: unknown): v is TokenValue {
  return isRecord(v) && typeof v.ref === 'string';
}

// ─── Document → flat resolved map ─────────────────────────────────────────────

// The in-progress entry: a TokenEntry plus a transient alias-resolution marker.
type MutableEntry = TokenEntry & { _done?: boolean };

// Walk a group tree, emitting one entry per token (an object with `$value`),
// carrying the nearest declared `$type` down to its descendants.
function flattenGroup(
  node: unknown,
  inheritedType: string | null,
  prefix: string,
  out: Map<string, MutableEntry>,
  budget = { nodes: 0 },
  depth = 0,
): void {
  if (!isRecord(node) || depth > 48) return;
  for (const [key, child] of Object.entries(node)) {
    if (++budget.nodes > 20000) return;
    if (key.startsWith('$')) continue; // group-level metadata ($type/$description/…)
    if (!isRecord(child)) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if ('$value' in child) {
      out.set(path, {
        path,
        type: canonicalTokenType(strOrNull(child.$type) ?? inheritedType),
        value: child.$value,
        description: strOrNull(child.$description),
        extensions: isRecord(child.$extensions) ? child.$extensions : null,
      });
    } else {
      flattenGroup(child, strOrNull(child.$type) ?? inheritedType, path, out, budget, depth + 1);
    }
  }
}

export { tokenSetNames } from './token-selection.ts';

function buildMergedMap(doc: UnknownRecord, opts: TokenResolveOptions): Map<string, MutableEntry> {
  const out = new Map<string, MutableEntry>();
  if (!tokenSetNames(doc)) {
    flattenGroup(doc, strOrNull(doc.$type), '', out);
    return out;
  }
  const budget = { nodes: 0 };
  for (const setName of resolveTokenSelection(doc, opts).sets) {
    const node = doc[setName];
    if (isRecord(node)) flattenGroup(node, strOrNull(node.$type), '', out, budget);
  }
  return out;
}

// Resolve `{path}` aliases in place, following chains, leaving cycles untouched.
// Gradient-typed tokens additionally get scoped composite resolution: aliases
// nested in their stops (`$value[].color`) resolve through the same cycle-safe
// walk, into a NEW array, since the raw stop objects belong to the caller's doc.
function resolveAliases(map: Map<string, MutableEntry>, problems = new Map<string, TokenMathReason>()): Map<string, MutableEntry> {
  const authored = new Map([...map].map(([path, entry]) => [path, { ...entry }]));
  const maths = (value: unknown, type: string | null, path: string): unknown => {
    if (!isTokenMath(value, type)) return value;
    const result = readTokenMath(value, ref => authored.get(ref));
    if (result.ok) return result.value;
    problems.set(path, result.reason);
    return value;
  };
  const resolving = new Set<string>();
  function resolve(path: string): unknown {
    const e = map.get(path);
    if (!e) return undefined;
    if (e._done) return e.value;
    if (resolving.size >= 128 || resolving.has(path)) return e.value; // cycle: stop, keep raw
    resolving.add(path);
    const calculated = maths(e.value, e.type, path);
    if (calculated !== e.value) {
      e.value = calculated;
    } else if (problems.has(path)) {
      // Keep the original expression when any operand failed.
    } else if (isAlias(e.value)) {
      const target = aliasPath(e.value);
      if (target != null) {
        const tv = resolve(target);
        if (tv !== undefined) {
          e.value = tv;
          if (problems.has(target)) problems.set(path, problems.get(target)!);
          const inherited = map.get(target)?.extensions?.[TOKEN_EXT];
          const own = e.extensions?.[TOKEN_EXT];
          if (isRecord(inherited) && inherited.faces && (!isRecord(own) || !own.faces)) {
            e.extensions = { ...e.extensions, [TOKEN_EXT]: { ...(isRecord(own) ? own : {}), faces: inherited.faces } };
          }
          if (e.type == null) { const te = map.get(target); if (te) e.type = te.type; }
        }
      }
    } else if (['gradient', 'shadow', 'typography', 'border', 'transition'].includes(e.type ?? '')) {
      let nodes = 0;
      const nested = (value: unknown, expected: string | null = e.type, depth = 0): unknown => {
        if (++nodes > 4096 || depth > 32) return value;
        if (expected && isTokenMath(value, expected)) return maths(value, expected, path);
        if (isAlias(value)) {
          if (!expected) return value;
          const target = aliasPath(value)!;
          const resolved = resolve(target);
          const actual = map.get(target)?.type;
          if (problems.has(target)) problems.set(path, problems.get(target)!);
          if (actual && actual !== expected) return value;
          return resolved === undefined || isAlias(resolved) ? value : resolved;
        }
        if (Array.isArray(value)) return value.map(v => nested(v, compositeElementType(expected), depth + 1));
        if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, nested(v, TOKEN_COMPOSITE_FIELDS[expected ?? '']?.[k] ?? null, depth + 1)]));
        return value;
      };
      e.value = nested(canonicalCompositeValue(e.value, e.type));
    }
    e._done = true;
    resolving.delete(path);
    return e.value;
  }
  for (const path of [...map.keys()]) resolve(path);
  for (const e of map.values()) delete e._done;
  return map;
}

/** Arithmetic failures from the same resolver used by createTokenSet. */
export function tokenMathProblems(doc: unknown, opts: TokenResolveOptions = {}): Map<string, TokenMathReason> {
  const problems = new Map<string, TokenMathReason>();
  if (isRecord(doc)) resolveAliases(buildMergedMap(doc, opts), problems);
  return problems;
}

// ─── Public: a resolved token set ─────────────────────────────────────────────

/**
 * Parse a DTCG document into a resolved token set for the given theme.
 * @param doc  a DTCG document (or null/garbage → an empty set)
 * @param opts optional theme selection
 */
export function createTokenSet(doc: unknown, opts: TokenResolveOptions = {}): TokenSet {
  const map = isRecord(doc)
    ? resolveAliases(buildMergedMap(doc, opts))
    : new Map<string, MutableEntry>();

  return {
    get size() { return map.size; },
    has: (path: string) => map.has(path),
    get: (path: string) => {
      const e = map.get(path);
      return e ? { ...e } : undefined;
    },
    /** Resolve a `{path}` alias or a bare dotted path to its concrete value. */
    resolve(ref: string): unknown {
      const key = isAlias(ref) ? aliasPath(ref) : ref;
      const e = key != null ? map.get(key) : undefined;
      return e ? e.value : undefined;
    },
    /** All tokens, optionally filtered by `$type`. */
    query({ type }: { type?: string } = {}): TokenEntry[] {
      let out = [...map.values()];
      if (type) out = out.filter(e => e.type === type);
      return out.map(e => ({ ...e }));
    },
    /** Colour tokens as picker-ready swatches (hex value, label, group, CMYK). */
    colors(): ColorSwatch[] {
      return [...map.values()].filter(e => e.type === 'color').map(toSwatch);
    },
    /**
     * Theme names declared in the document, in source order. `id` is present when
     * the source gives one, and `kind` when the theme's group declares what it
     * means (plans/319: `mode`, `colourway`, ...). In such a group the canonical
     * theme also carries `canonical: true`, so a reader can pin the group to it
     * (the app chrome does) without a second document read. Groups with no kind
     * carry neither, so their listing is unchanged.
     */
    themes(): { name: string; group: string | null; id?: string; kind?: TokenAxisKind; canonical?: true }[] {
      const themesArr = isRecord(doc) && Array.isArray(doc.$themes) ? doc.$themes : null;
      if (!themesArr) return [];
      const axes = new Map(readTokenAxes(doc).axes.filter(a => a.kind).map(a => [a.group, a]));
      return themesArr.map((t) => {
        const r = isRecord(t) ? t : {};
        const id = strOrNull(r.id);
        const axis = axes.get(strOrNull(r.group) ?? '');
        const optionId = id ?? strOrNull(r.name);
        return {
          name: strOrNull(r.name) ?? id ?? '',
          group: strOrNull(r.group),
          ...(id ? { id } : {}),
          ...(axis ? { kind: axis.kind! } : {}),
          ...(axis && optionId === axis.canonical ? { canonical: true as const } : {}),
        };
      });
    },
  };
}

export function toSwatch(e: TokenEntry): ColorSwatch {
  const segs = e.path.split('.');
  const leaf = segs[segs.length - 1] ?? '';
  const extRaw = e.extensions ? e.extensions[TOKEN_EXT] : null;
  const ext = isRecord(extRaw) ? extRaw : null;
  const vendorName = ext ? printableText(ext.name) : '';
  return {
    ref: `{${e.path}}`,
    path: e.path,
    name: (vendorName && vendorName.length <= 80 ? vendorName : '') || e.description || prettify(leaf),
    group: (ext ? strOrNull(ext.group) : null) ??
      (segs.length > 1 ? prettify(segs[segs.length - 2] ?? '') : null),
    // toSwatch is only called on e.type === 'color' (see swatches()), so colorToHex
    // returns a real hex here; '' is a contract-satisfying fallback (ColorSwatch.value
    // is a non-null string) that a malformed colour value can never actually hit.
    //
    // An AUTHORED sRGB face wins over the automatic bake. This is Phase 9 of
    // plans/60-color-spaces.md, and it is one line here rather than a change per
    // export path because every consumer of a brand colour funnels through this
    // field. The reason it must win: the automatic section 14.2 gamut map picks the
    // nearest reproducible colour by ΔE, and a brand will often prefer a
    // DIFFERENT sRGB green, one that reads as the same brand colour to a human
    // even though it is not the closest by measurement. Left unhonoured, the
    // override would be decoration.
    //
    // Only sRGB, deliberately. A wider face cannot be substituted into a field
    // typed as a hex without being baked itself, which would throw away exactly
    // what it was authored to carry; `faces` below carries those untouched for a
    // consumer that can use them.
    value: srgbFace(ext) ?? colorToHex(e.value) ?? '',
    ...(colorCss(e.value) ? { css: colorCss(e.value)! } : {}),
    description: e.description ?? null,
    cmyk: ext && isNumberArray(ext.cmyk) ? ext.cmyk : null,
    spot: ext ? readSpotColor(ext.spot) : null,
    ...(ext ? facesOf(ext) : {}),
  };
}

/**
 * The authored sRGB override as a hex, or null.
 *
 * Re-serialised through `colorToHex` rather than passed through verbatim: a face
 * is stored in whatever notation its author typed (`oklch(...)`, a named colour,
 * a hex), and `ColorSwatch.value` is contractually a hex string. A face that will
 * not parse is IGNORED rather than emitted. A malformed override must not be
 * able to make a brand colour render as nothing.
 */
function srgbFace(ext: Record<string, unknown> | null): string | null {
  if (!ext) return null;
  const face = readFaces(ext).get('srgb');
  if (!face || typeof face.value !== 'string') return null;
  return colorToHex(face.value) ?? null;
}

/** The `faces` field, present only when the token actually has overrides. An
 *  empty object on every swatch would be noise in every serialised payload. */
function facesOf(ext: Record<string, unknown>): { faces?: Record<string, string | number[]> } {
  const stored = readFaces(ext);
  if (!stored.size) return {};
  const faces: Record<string, string | number[]> = {};
  for (const [target, f] of stored) faces[target] = f.value;
  return { faces };
}

function prettify(slug: string): string {
  return String(slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

const unprintable = (code: number): boolean => code < 0x20 || (code >= 0x7f && code <= 0x9f)
  || (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
/** Inert one-line text: control and direction characters become spaces. */
export const printableText = (value: unknown): string => typeof value === 'string'
  ? Array.from(value, ch => unprintable(ch.charCodeAt(0)) ? ' ' : ch).join('').replace(/\s+/g, ' ').trim()
  : '';

/**
 * A colour's name under plan 381's rule: the vendor extension's `name`, else the
 * description when it reads as a label (32 characters or fewer, with none of
 * `. : ; ,`), else the last segment of the path made readable. Swatches still take
 * their name from the description; this is the rule the brand check uses to name
 * the colour an alternate value belongs to.
 */
export function colourNameOf(e: Pick<TokenEntry, 'path' | 'description' | 'extensions'>): string {
  const ext = e.extensions ? e.extensions[TOKEN_EXT] : null;
  const own = isRecord(ext) ? printableText(ext.name) : '';
  if (own && own.length <= 80) return own;
  const description = printableText(e.description);
  if (description && description.length <= 32 && !/[.:;,]/.test(description)) return description;
  return prettify(e.path.split('.').at(-1) ?? '');
}

/**
 * Resolve a stored input value to a concrete colour string for hydration/display.
 * Accepts a token value object ({ref, value}), a bare alias string, or a plain
 * colour string (returned untouched, existing tools are unaffected).
 */
export function resolveColorValue(
  tokenSet: Pick<TokenSet, 'resolve'> | null | undefined,
  stored: unknown,
): unknown {
  if (isTokenValue(stored)) {
    const r = tokenSet?.resolve(stored.ref);
    return r !== undefined ? colorToHex(r) : colorToHex(stored.value);
  }
  if (isAlias(stored)) {
    const r = tokenSet?.resolve(stored);
    return r !== undefined ? colorToHex(r) : undefined;
  }
  return stored; // plain colour string (or non-string): leave exactly as-is
}

// ─── Typography composites ───────────────────────────────────────────────────

/**
 * The font families named by a typography-ish token value.
 *
 * Penpot exports a `$type: "typography"` composite whose `$value` uses PLURAL
 * keys (`fontFamilies`, `fontSizes`, `fontWeights`, …); Tokens Studio and
 * hand-authored docs use the singular ones, and a family itself can be a
 * string, a comma-joined stack, or an array (Penpot stores split families).
 * A bare string `$value` is a whole-token alias or a family name outright.
 *
 * Families only, deliberately: sizes, weights and line heights carry units and
 * scales this function has no business guessing at. Returns `[]` for anything
 * unreadable, deduped, in the order the value declares them, aliases dropped.
 */
export function typographyFamilies(value: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const take = (v: unknown): void => {
    if (Array.isArray(v)) { for (const item of v) take(item); return; }
    if (typeof v !== 'string' || isAlias(v)) return;
    // A stack ("Work Sans, sans-serif") names its families in order.
    for (const part of v.split(',')) {
      const fam = part.trim().replace(/^['"]+|['"]+$/g, '').trim();
      if (!fam || seen.has(fam)) continue;
      seen.add(fam);
      out.push(fam);
    }
  };
  if (typeof value === 'string' || Array.isArray(value)) { take(value); return out; }
  if (!isRecord(value)) return out;
  take(value.fontFamilies ?? value.fontFamily);
  return out;
}

// ─── Colour normalisation ─────────────────────────────────────────────────────

/** Normalise any DTCG/CSS colour form Penpot can emit to a hex string. */
export function colorToHex(value: unknown): string | null | undefined {
  if (value == null) return value as null | undefined;
  if (isRecord(value)) {
    if (typeof value.colorSpace === 'string' && value.colorSpace !== 'srgb') { const css = colorCss(value); const parsed = css && parseColor(css); return parsed ? colorToHexString(parsed) : null; }
    if (typeof value.hex === 'string') return normHex(value.hex);
    if (Array.isArray(value.components)) {
      const [r, g, b] = value.components; // srgb components, 0–1
      return rgbaToHex(Number(r) * 255, Number(g) * 255, Number(b) * 255,
        value.alpha == null ? 1 : Number(value.alpha));
    }
    // An object we can't read as a colour must NOT flow on verbatim. It would
    // stringify to "[object Object]" in a swatch and render an <input type=color>
    // blank. Return null so callers treat it as "no colour".
    return null;
  }
  const s = String(value).trim();
  if (s.toLowerCase() === 'transparent') return 'transparent';
  if (s.startsWith('#')) return normHex(s);
  if (/^(?:ok)?lch\(/i.test(s)) {
    // oklch()/lch(): the OKLCH-native brand-token format. The conversion math
    // is brand-derive.ts's (single source of truth), never duplicated here.
    // Deliberately NOT routed through css-color.ts: oklchToHex's chroma-reduction
    // gamut mapping is what every stored brand token was authored against, and
    // unifying the two mappers is a decision of its own (plans/60-color-spaces.md
    // Phase 2), not a side effect of fixing the parsers.
    const ok = parseOklch(s);
    if (ok) return oklchToHex(ok);
  }
  // A plain colour ident ("rebeccapurple") passes through untouched. Callers
  // (extractSvgColors) rely on getting the name back verbatim, and it is already
  // a safe CSS value. Checked BEFORE the parser, which would resolve it to hex.
  if (/^[a-z][a-z0-9-]*$/i.test(s)) return s;
  // Every other CSS colour form goes through the engine's CSS Color 4 parser:
  // rgb()/hsl() in either syntax, hwb(), lab(), oklab(), color(<space> …). It
  // returns a structured value or null, never a passthrough string, so the
  // injection guard below is inherent: token values come from untrusted imported
  // documents and colorToHex's output lands in inline style attributes, where
  // "red;background:url(//evil)" or "expression(alert(1))" would otherwise
  // inject live CSS declarations. Unreadable input is "no colour".
  const parsed = parseColor(s);
  return parsed ? colorToHexString(parsed) : null;
}

// Strict hex only: expand #rgb/#rgba, reject anything that isn't a pure
// 6/8-digit hex afterwards. "#fff;background:url(//x)" must not pass through.
function normHex(s: string): string | null {
  let h = s.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(h) || /^#[0-9a-f]{4}$/.test(h)) {
    h = '#' + h.slice(1).split('').map(c => c + c).join('');
  }
  return /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/.test(h) ? h : null;
}

function rgbaToHex(r: number, g: number, b: number, a = 1): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(Number(n) || 0))).toString(16).padStart(2, '0');
  const base = `#${h(r)}${h(g)}${h(b)}`;
  return a >= 1 ? base : base + h(a * 255);
}
