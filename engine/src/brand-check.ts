// SPDX-License-Identifier: MPL-2.0
/** Checks authored Design values against one selected design system. No rendering. */
import { aliasPath, colourNameOf, createTokenSet } from './tokens.ts';
import { deltaEOk } from './color-tools.ts';
import { readColourAlternates } from './colour-alternates.ts';
import { colorToHexString, parseColor } from './css-color.ts';
import { brandContext } from './brand-context.ts';
import { parseTreatedAssetId, stripAssetModifiers } from './photo-treatment.ts';
import { AUTO_ASSET_MEMBER, parseMemberAssetId } from './asset-modifiers.ts';
import { allMemberMarkIds, allRelationMarkIds } from './brand-members.ts';
import { AUTO_ASSET_THEME, parseThemedAssetId } from './icon-theme.ts';
import { fontStandInNotice } from './font-assets.ts';

export interface BrandFix { layerId: string; field: string; before: unknown; after: string }
export interface BrandFinding {
  id: string;
  /** `mark`: a partner mark measured against its kit's rules, from `checkGuestMarks` (partner-kit-check.ts). */
  kind: 'color' | 'font' | 'asset' | 'reference' | 'coverage' | 'mark';
  status: 'review' | 'unknown';
  layerId?: string;
  label: string;
  field?: string;
  value?: string;
  suggestion?: string;
  fix?: BrandFix;
  /** A `mark` finding's kit rule. */
  rule?: 'min-size' | 'clear-space' | 'treatment';
  /** A `mark` finding's sentence in English, the one `lolly check` prints. */
  message?: string;
  /** What a `mark` finding's rule asks, beside `value`, what was measured. */
  expected?: string;
  /** The company a `mark` finding's kit belongs to, or the design system for its own mark. */
  company?: string;
  /** A `mark` finding about the design system's own mark (plan 381), held to its own mark rules. */
  own?: boolean;
  /** Other layers a `mark` finding names: those inside the clear space, or the photo beneath. */
  related?: string[];
  /** A `font` finding about the file a family is drawn from (plan 376); `message` holds its sentence. */
  fontFile?: 'no-file' | 'stand-in';
  /**
   * A `color` finding whose value is one of a token's second values (plan 381): the
   * token, the colour's name and where that value comes from. `suggestion` and the fix
   * give the token's own value.
   */
  alternateOf?: { path: string; name: string; source?: string };
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const valueText = (v: unknown): string => typeof v === 'string' ? v : record(v) && typeof v.ref === 'string' ? v.ref : '';
const families = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).flatMap(value =>
  typeof value === 'string' ? value.split(',').map(name => name.replace(/["']/g, '').trim().toLowerCase()).filter(Boolean) : []);

/**
 * Catalog facts a check may add (plan 291 W3): the pack's asset ids, so a catalog icon or
 * photo is a known asset, and the icon-theme and photo-treatment ids its `?theme=` and
 * `?treatment=` modifiers may name. Left out, only `asset.*` token ids are known.
 */
export interface BrandCheckCatalogOpts {
  assets?: readonly string[];
  iconThemes?: readonly string[];
  treatments?: readonly string[];
}

/**
 * A partner kit attached as a guest (plans/82 M8): its colours and its logos' asset ids.
 * A layer painted in a kit colour, or drawing a kit logo, is the partner's on purpose, so
 * the brand check counts it as compared and never flags it against the lead brand. The
 * kit's own rules are `checkGuestMarks`' (partner-kit-check.ts).
 */
export interface BrandCheckGuestOpts {
  guest?: { colours?: readonly string[]; assets?: readonly string[] };
}

/**
 * What the host draws each family with (plan 376), keyed by the family in lower case: its
 * own font file (`{}`), a stand-in a font row gives (`{ standIn }`, with `shared` when the
 * row is in a shared root, which Lolly supplies), or no file at all (`null`). A family left
 * out is not judged. `brandCheckFontFamilies` lists the families a document asks for, so a
 * host can answer for each before the check runs.
 */
export interface BrandCheckFontOpts {
  fontFiles?: ReadonlyMap<string, { standIn?: string; shared?: boolean } | null>;
}

/** CSS generic families and keywords a host maps to a face of its own choosing. */
const GENERIC_FAMILY = /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|math|emoji|fangsong|ui-[a-z-]+|inherit|initial|unset|-.*)$/i;

/** The family a text layer asks for first, as written, after its font role or token resolves. */
function askedFamily(row: Record<string, unknown>, tokens: ReturnType<typeof createTokenSet>): string | undefined {
  const font = valueText(row.font) || 'sans';
  const role = ({ sans: 'font.brand', display: 'font.display', mono: 'font.mono' } as Record<string, string>)[font];
  const path = aliasPath(font) ?? role;
  if (path && !tokens.has(path)) return undefined;
  const resolved = path ? tokens.resolve(path) : font;
  const first = (Array.isArray(resolved) ? resolved : [resolved]).flatMap(value =>
    typeof value === 'string' ? value.split(',').map(name => name.replace(/["']/g, '').trim()).filter(Boolean) : [])[0];
  return first && !GENERIC_FAMILY.test(first) ? first : undefined;
}

/** The families a document's visible text layers ask for first, once each, in layer order. */
export function brandCheckFontFamilies(boxes: unknown, doc: unknown, opts: { theme?: string } = {}): string[] {
  const tokens = createTokenSet(doc, opts);
  const out = new Map<string, string>();
  for (const row of (Array.isArray(boxes) ? boxes.filter(record) : []).slice(0, 5000)) {
    if (row.hidden === true || row.hidden === 'true' || !row.text) continue;
    const family = askedFamily(row, tokens);
    if (family && !out.has(family.toLowerCase())) out.set(family.toLowerCase(), family);
  }
  return [...out.values()];
}

export function checkBrandDesign(boxes: unknown, doc: unknown, opts: { theme?: string } & BrandCheckCatalogOpts & BrandCheckGuestOpts & BrandCheckFontOpts = {}) {
  const context = brandContext(doc, opts);
  const tokens = createTokenSet(doc, opts);
  const findings: BrandFinding[] = [];
  const checked = { colors: 0, fonts: 0, assets: 0 };
  // A fully transparent token (`color.brand.transparent`) is not a colour a layer can be
  // nudged to, and its distance to any opaque colour is NaN, which used to win the
  // nearest search and flag every colour in a document, exact brand values included.
  const palette = context.colors.filter(c => { const parsed = parseColor(c.value); return !!parsed && parsed.alpha > 0; });
  const allowedFonts = new Set(context.fonts.flatMap(f => families(f.value)));
  const allowedAssets = new Set([...context.assets.map(a => a.id), ...allMemberMarkIds(doc), ...allRelationMarkIds(doc)]);
  const catalogAssets = new Set(Array.isArray(opts.assets) ? opts.assets.filter(id => typeof id === 'string') : []);
  const guestColours = new Set((Array.isArray(opts.guest?.colours) ? opts.guest.colours : []).map(c => { const p = parseColor(String(c)); return p && p.alpha > 0 ? colorToHexString({ ...p, alpha: 1 }).toLowerCase() : ''; }).filter(Boolean));
  const guestAssets = new Set((Array.isArray(opts.guest?.assets) ? opts.guest.assets : []).filter(id => typeof id === 'string'));
  let uploads = 0;
  const fontFilesSaid = new Set<string>();
  const nearest = new Map<string, { path: string; value: string; distance: number }>();
  // A colour's second values (plan 381): a layer painted in one is read as that colour,
  // and the finding says where the value comes from. Only an opaque screen value matches.
  type Second = { path: string; value: string; name: string; hex: string; source?: string };
  let seconds: Second[] | null = null;
  const secondOf = (raw: string): Second | null => {
    seconds ??= palette.flatMap((color): Second[] => {
      const entry = tokens.get(color.path);
      if (!entry) return [];
      return readColourAlternates(entry.extensions).alternates.flatMap(alternate => {
        const parsed = alternate.value ? parseColor(alternate.value) : null;
        return alternate.value && parsed && parsed.alpha === 1
          ? [{ path: color.path, value: color.value, name: colourNameOf(entry), hex: alternate.value, ...(alternate.source ? { source: alternate.source } : {}) }]
          : [];
      });
    }).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    return seconds.find(second => deltaEOk(raw, second.hex) < 0.000001) ?? null;
  };
  const rows = Array.isArray(boxes) ? boxes.filter(record) : [];
  if (!Array.isArray(boxes)) findings.push({ id: 'brand.document', kind: 'coverage', status: 'unknown', label: 'No readable composition.' });
  const counts = new Map<string, number>();
  for (const row of rows) if (typeof row.id === 'string') counts.set(row.id, (counts.get(row.id) ?? 0) + 1);
  for (const row of rows.slice(0, 5000)) {
    if (row.hidden === true || row.hidden === 'true') continue;
    const id = typeof row.id === 'string' ? row.id : '';
    const label = String(row.name || (typeof row.text === 'string' ? row.text.slice(0, 40) : '') || id || 'Layer');
    const add = (field: string, kind: BrandFinding['kind'], status: BrandFinding['status'], value: string, suggestion?: string, after?: string, alternateOf?: BrandFinding['alternateOf']): void => {
      findings.push({ id: `brand.${kind}.${id}.${field}`, layerId: id, label, field, kind, status, value, suggestion,
        ...(after && id && counts.get(id) === 1 && row.locked !== true && row.locked !== 'true' ? { fix: { layerId: id, field, before: row[field], after } } : {}),
        ...(alternateOf ? { alternateOf } : {}),
      });
    };
    for (const field of ['bg', 'fg', 'stroke']) {
      if (field === 'fg' && !row.text) continue;
      const raw = valueText(row[field]);
      if (!raw || raw === 'transparent' || raw === 'none') continue;
      const path = aliasPath(raw) ?? (record(row[field]) ? valueText(row[field]).replace(/^\{|\}$/g, '') : null);
      if (path) {
        if (!tokens.has(path) || tokens.get(path)?.type !== 'color' || !parseColor(String(tokens.resolve(path)))) add(field, 'reference', 'unknown', raw);
        else checked.colors++;
        continue;
      }
      const parsed = parseColor(raw);
      if (parsed?.alpha === 0) continue;
      // A partner kit colour, opaque or as a scrim, is the guest's own and is not judged.
      if (parsed && guestColours.size && guestColours.has(colorToHexString({ ...parsed, alpha: 1 }).toLowerCase())) { checked.colors++; continue; }
      // A palette colour with an alpha channel (`#13294bcc`, a scrim over a photo) is that
      // palette colour (plan 291 M3b). Any other translucent colour cannot be compared:
      // what it looks like depends on what it is drawn over.
      if (parsed && parsed.alpha < 1 && palette.length) {
        const base = colorToHexString({ ...parsed, alpha: 1 });
        if (palette.some(color => deltaEOk(base, color.value) < 0.000001)) { checked.colors++; continue; }
      }
      if (!parsed || parsed.alpha < 1) { add(field, 'color', 'unknown', raw); continue; }
      if (!palette.length) { add(field, 'color', 'unknown', raw); continue; }
      checked.colors++;
      let closest = nearest.get(raw);
      if (!closest) {
        for (const color of palette) {
          const distance = deltaEOk(raw, color.value);
          if (!Number.isFinite(distance)) continue;
          if (!closest || distance < closest.distance || (distance === closest.distance && color.path < closest.path)) closest = { path: color.path, value: color.value, distance };
        }
        nearest.set(raw, closest!);
      }
      if (!closest) continue;
      if (closest.distance < 0.000001) continue;
      const second = secondOf(raw);
      if (second) {
        add(field, 'color', 'review', raw, second.value, `{${second.path}}`, { path: second.path, name: second.name, ...(second.source ? { source: second.source } : {}) });
        continue;
      }
      add(field, 'color', 'review', raw, closest.value, `{${closest.path}}`);
    }
    if (row.text) {
      const font = valueText(row.font) || 'sans';
      const role = ({ sans: 'font.brand', display: 'font.display', mono: 'font.mono' } as Record<string, string>)[font];
      const path = aliasPath(font) ?? role;
      const resolved = path ? tokens.resolve(path) : font;
      const resolvedFamilies = families(resolved);
      if (!allowedFonts.size || !resolvedFamilies.length || (path && !tokens.has(path))) add('font', 'font', 'unknown', font);
      else {
        checked.fonts++;
        if (resolvedFamilies.some(name => !allowedFonts.has(name))) add('font', 'font', 'review', font, context.fonts[0]?.value, tokens.has('font.brand') ? 'sans' : undefined);
      }
      // Whether the family has a file to draw from: once for each family, at its first layer.
      const asked = opts.fontFiles ? askedFamily(row, tokens) : undefined;
      const file = asked && opts.fontFiles ? opts.fontFiles.get(asked.toLowerCase()) : undefined;
      if (asked && file !== undefined && (file === null || file.standIn) && !fontFilesSaid.has(asked.toLowerCase())) {
        fontFilesSaid.add(asked.toLowerCase());
        const fontFile = file === null ? 'no-file' as const : 'stand-in' as const;
        findings.push({ id: `brand.font.${id}.${fontFile}`, layerId: id, label, field: 'font', kind: 'font', fontFile,
          status: fontFile === 'no-file' ? 'review' : 'unknown', value: asked,
          message: file === null ? `${asked} has no font file in this design system.` : fontStandInNotice(asked, file.standIn!, file.shared === true) });
      }
    }
    const image = valueText(row.image) || (record(row.image) && typeof row.image.id === 'string' ? row.image.id : '');
    // An uploaded picture (`user/...`, or a ref whose source is the user) is the author's
    // own media, not a catalog asset: it is counted, never reviewed against the pack.
    const upload = image.startsWith('user/') || (record(row.image) && row.image.source === 'user');
    if (image && upload) {
      uploads++;
      // The upload is the author's, but a photo look on it (plan 291 W7) is the pack's:
      // a look the design system does not declare is a reference that resolves to nothing.
      const look = parseTreatedAssetId(image).treatment;
      if (look && Array.isArray(opts.treatments) && !opts.treatments.includes(look)) add('image', 'reference', 'unknown', image);
    }
    else if (image) {
      const assetId = aliasPath(image) ? tokens.resolve(image) : image;
      // A partner kit's logo is a known asset; its theme or treatment is still checked.
      const guest = typeof assetId === 'string' && guestAssets.has(stripAssetModifiers(assetId));
      if ((!allowedAssets.size && !catalogAssets.size && !guest) || typeof assetId !== 'string') add('image', 'asset', 'unknown', image);
      else {
        checked.assets++;
        const base = stripAssetModifiers(assetId);
        const theme = parseThemedAssetId(assetId).theme;
        const treatment = parseTreatedAssetId(assetId).treatment;
        const memberMod = parseMemberAssetId(assetId).member;
        const exact = allowedAssets.has(assetId);
        if (!exact && !allowedAssets.has(base) && !catalogAssets.has(base) && !guest) add('image', 'asset', 'review', image);
        // `?theme=auto` (plan 291 W4) and `?member=auto` (plan 391) are known by construction.
        else if (!exact && memberMod && memberMod !== AUTO_ASSET_MEMBER) add('image', 'reference', 'unknown', image);
        else if (!exact && theme && theme !== AUTO_ASSET_THEME && Array.isArray(opts.iconThemes) && !opts.iconThemes.includes(theme)) add('image', 'reference', 'unknown', image);
        else if (!exact && treatment && Array.isArray(opts.treatments) && !opts.treatments.includes(treatment)) add('image', 'reference', 'unknown', image);
      }
    }
  }
  return {
    findings, checked,
    coverage: { truncated: rows.length > 5000, colors: palette.length > 0, fonts: allowedFonts.size > 0, assets: allowedAssets.size > 0 || catalogAssets.size > 0 },
    uploads,
    requiresMount: ['computed contrast', 'font availability', 'text layout'],
    notAssessed: ['gradients', 'effects', 'nested tool content', 'motion', 'rights', 'subjective quality'],
  };
}

/** Compare before writing so a delayed fix cannot overwrite a newer edit or a locked layer. */
export function applyBrandFix(boxes: unknown, fix: BrandFix): Record<string, unknown>[] | null {
  if (!Array.isArray(boxes) || !['bg', 'fg', 'stroke', 'font'].includes(fix.field)) return null;
  const matches = boxes.filter(row => record(row) && row.id === fix.layerId);
  if (matches.length !== 1) return null;
  const target = matches[0] as Record<string, unknown>;
  if (target.locked === true || target.locked === 'true' || JSON.stringify(target[fix.field]) !== JSON.stringify(fix.before)) return null;
  return boxes.map(row => row === target ? { ...row, [fix.field]: fix.after } : row);
}
