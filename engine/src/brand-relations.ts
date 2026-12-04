// SPDX-License-Identifier: MPL-2.0
/**
 * Related brands (plan 391 M7): parents, endorsers, funders and partners
 * declared under `$extensions["com.suse.lolly"].relations`.
 *
 * Pure: no DOM, no clock, no network, no filesystem.
 */
import { TOKEN_EXT } from './token-ext.ts';
import { communicationsOf } from './communications.ts';
import { parseColorToSrgb8 } from './css-color.ts';
import { aliasPath, createTokenSet } from './tokens.ts';
import { stripAssetModifiers } from './asset-modifiers.ts';
import { groundUnderDesignLayer, surfaceColourResolver } from './surface-variant.ts';

/** Role of a related brand (plan 391 M7). */
export type BrandRelationRoleV1 = 'parent' | 'endorser' | 'funder' | 'partner';

/** Placement of a related brand's mark relative to its line (plan 391 M7). */
export type BrandRelationPlaceV1 = 'after-line' | 'beside' | 'foot';

/** One mark of a related brand and the grounds it is permitted on. */
export interface BrandRelationMarkV1 {
  asset: string;
  grounds: string[];
}

/** Stated usage terms for a related brand's mark. */
export interface BrandRelationTermsV1 {
  minHeight?: { px?: number; mm?: number; pt?: number };
  clearSpace?: number;
  [key: string]: unknown;
}

/** One related brand: a parent, endorser, funder or partner (plan 391 M7). */
export interface BrandRelationV1 {
  id: string;
  label: string;
  role: BrandRelationRoleV1;
  marks?: BrandRelationMarkV1[];
  line?: string;
  place?: BrandRelationPlaceV1;
  communications?: string[];
  kit?: string | null;
  terms?: BrandRelationTermsV1 | null;
  [key: string]: unknown;
}

export const BRAND_RELATIONS_MAX = 32;
export const BRAND_RELATION_MARKS_MAX = 8;
export const BRAND_RELATION_LINE_MAX = 200;
export const BRAND_RELATION_GROUNDS_MAX = 32;
export const BRAND_RELATION_COMMUNICATIONS_MAX = 64;
export const BRAND_RELATION_ROLES = ['parent', 'endorser', 'funder', 'partner'] as const;
export const BRAND_RELATION_PLACES = ['after-line', 'beside', 'foot'] as const;
export const BRAND_RELATION_SURFACE_GROUNDS = ['light', 'dark', 'photo'] as const;
/** sRGB Euclidean distance tolerance for matching a surface colour against a hex ground list. */
export const RELATION_GROUND_TOLERANCE = 18;

export interface BrandRelationProblem {
  pointer: string;
  message: string;
}

export type BrandRelationsReading =
  | { state: 'absent' | 'readable'; relations: BrandRelationV1[]; problems: [] }
  | { state: 'unreadable'; relations: []; problems: BrandRelationProblem[] };

export interface RelationHouseFinding {
  ruleId: string;
  kind: 'logo-surface';
  layerId: string;
  artboardId?: string;
  field?: string;
  value?: string;
  expected?: string;
  message: string;
  requirement: 'required' | 'advisory';
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const nonBlank = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max && /\S/.test(value);
const HEX6 = /^#[0-9a-f]{6}$/i;

function isSurfaceGround(value: string): boolean {
  return (BRAND_RELATION_SURFACE_GROUNDS as readonly string[]).includes(value);
}

/** Normalise a ground entry: `light`, `dark`, `photo`, or six-digit lowercase hex. */
export function normaliseRelationGround(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  if (isSurfaceGround(trimmed)) return trimmed;
  if (HEX6.test(trimmed)) return trimmed;
  return null;
}

/** Read a relation id from user input (`$relation`, `--relation`). */
export function readRelation(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 160 ? trimmed : null;
}

/** Read `__relation` from a Design document's stored values object. */
export function savedRelation(values: unknown): string | null {
  return record(values) && Object.hasOwn(values, '__relation')
    ? readRelation(values.__relation)
    : null;
}

/**
 * Validate a `relations` array against every bound and cross-reference rule.
 * Invalid records are refused whole with field-level JSON pointers.
 * Unknown keys on each relation object are kept and ignored.
 */
export function brandRelationsReading(value: unknown, opts: { doc?: unknown } = {}): BrandRelationsReading {
  if (value === undefined) return { state: 'absent', relations: [], problems: [] };
  const problems: BrandRelationProblem[] = [];
  const fail = (pointer: string, message: string): void => {
    problems.push({ pointer, message: `${pointer}: ${message}` });
  };
  if (!Array.isArray(value)) {
    return {
      state: 'unreadable',
      relations: [],
      problems: [{ pointer: '/relations', message: '/relations: Expected a list of relations.' }],
    };
  }
  if (value.length > BRAND_RELATIONS_MAX) {
    fail('/relations', `Expected at most ${BRAND_RELATIONS_MAX} relations.`);
  }

  const parsed: BrandRelationV1[] = [];
  const seenIds = new Set<string>();

  value.slice(0, BRAND_RELATIONS_MAX).forEach((raw: unknown, i: number) => {
    const path = `/relations/${i}`;
    if (!record(raw)) {
      fail(path, 'Expected a relation object.');
      return;
    }
    if (!nonBlank(raw.id, 160)) {
      fail(`${path}/id`, 'Expected a nonblank relation id of at most 160 characters.');
    } else if (seenIds.has(raw.id)) {
      fail(`${path}/id`, `Duplicate relation id "${raw.id}".`);
    } else {
      seenIds.add(raw.id);
    }
    if (!nonBlank(raw.label, 500)) {
      fail(`${path}/label`, 'Expected a nonblank relation label of at most 500 characters.');
    }
    if (!(BRAND_RELATION_ROLES as readonly unknown[]).includes(raw.role)) {
      fail(`${path}/role`, `Expected ${BRAND_RELATION_ROLES.join(', ')}.`);
    }

    let normalisedMarks: BrandRelationMarkV1[] | undefined;
    if (raw.marks !== undefined) {
      if (!Array.isArray(raw.marks)) {
        fail(`${path}/marks`, 'Expected a list of relation marks.');
      } else {
        if (raw.marks.length > BRAND_RELATION_MARKS_MAX) {
          fail(`${path}/marks`, `Expected at most ${BRAND_RELATION_MARKS_MAX} marks per relation.`);
        }
        normalisedMarks = [];
        raw.marks.slice(0, BRAND_RELATION_MARKS_MAX).forEach((mark: unknown, j: number) => {
          const mPath = `${path}/marks/${j}`;
          if (!record(mark)) {
            fail(mPath, 'Expected a mark object with asset and grounds.');
            return;
          }
          if (!nonBlank(mark.asset, 500)) {
            fail(`${mPath}/asset`, 'Expected a nonblank mark asset id.');
          }
          if (!Array.isArray(mark.grounds) || mark.grounds.length === 0) {
            fail(`${mPath}/grounds`, 'Expected a non-empty list of allowed grounds.');
          } else {
            if (mark.grounds.length > BRAND_RELATION_GROUNDS_MAX) {
              fail(`${mPath}/grounds`, `Expected at most ${BRAND_RELATION_GROUNDS_MAX} grounds.`);
            }
            const grounds: string[] = [];
            mark.grounds.slice(0, BRAND_RELATION_GROUNDS_MAX).forEach((g: unknown, k: number) => {
              const norm = normaliseRelationGround(g);
              if (!norm) {
                fail(`${mPath}/grounds/${k}`, 'Expected light, dark, photo or a six-digit hex colour (#rrggbb).');
              } else {
                grounds.push(norm);
              }
            });
            if (typeof mark.asset === 'string') {
              normalisedMarks!.push({ asset: mark.asset.trim(), grounds });
            }
          }
        });
      }
    }

    if (raw.line !== undefined) {
      if (typeof raw.line !== 'string') fail(`${path}/line`, 'Expected a string.');
      else if (raw.line.length > BRAND_RELATION_LINE_MAX) {
        fail(`${path}/line`, `Expected at most ${BRAND_RELATION_LINE_MAX} characters.`);
      }
    }

    if (raw.place !== undefined && !(BRAND_RELATION_PLACES as readonly unknown[]).includes(raw.place)) {
      fail(`${path}/place`, `Expected ${BRAND_RELATION_PLACES.join(', ')}.`);
    }

    if (raw.communications !== undefined) {
      if (!Array.isArray(raw.communications)) {
        fail(`${path}/communications`, 'Expected a list of communication ids.');
      } else {
        if (raw.communications.length > BRAND_RELATION_COMMUNICATIONS_MAX) {
          fail(`${path}/communications`, `Expected at most ${BRAND_RELATION_COMMUNICATIONS_MAX} communication ids.`);
        }
        raw.communications.forEach((comm: unknown, j: number) => {
          if (!nonBlank(comm, 160)) fail(`${path}/communications/${j}`, 'Expected a nonblank communication id.');
        });
      }
    }

    if (raw.kit !== undefined && raw.kit !== null && !nonBlank(raw.kit, 500)) {
      fail(`${path}/kit`, 'Expected a nonblank kit id or null.');
    }

    if (raw.terms !== undefined && raw.terms !== null) {
      if (!record(raw.terms)) {
        fail(`${path}/terms`, 'Expected a terms object or null.');
      } else {
        if (raw.terms.minHeight !== undefined) {
          if (!record(raw.terms.minHeight)) {
            fail(`${path}/terms/minHeight`, 'Expected an object with px, mm or pt.');
          } else {
            for (const unit of ['px', 'mm', 'pt'] as const) {
              const v = raw.terms.minHeight[unit];
              if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v <= 0)) {
                fail(`${path}/terms/minHeight/${unit}`, 'Expected a positive finite number.');
              }
            }
          }
        }
        if (raw.terms.clearSpace !== undefined) {
          const cs = raw.terms.clearSpace;
          if (typeof cs !== 'number' || !Number.isFinite(cs) || cs < 0) {
            fail(`${path}/terms/clearSpace`, 'Expected a non-negative finite number.');
          }
        }
      }
    }

    const cloned = structuredClone(raw) as BrandRelationV1;
    if (normalisedMarks) cloned.marks = normalisedMarks;
    cloned.role = raw.role as BrandRelationRoleV1;
    if (raw.place !== undefined) cloned.place = raw.place as BrandRelationPlaceV1;
    parsed.push(cloned);
  });

  if (opts.doc !== undefined && record(opts.doc)) {
    const commReading = communicationsOf(opts.doc);
    const commIds = commReading.state === 'readable'
      ? new Set(commReading.communications.map(c => c.id))
      : null;
    if (commIds) {
      parsed.forEach((rel, i) => {
        if (!Array.isArray(rel.communications)) return;
        rel.communications.forEach((comm, j) => {
          if (typeof comm === 'string' && comm !== '*' && !commIds.has(comm)) {
            fail(`/relations/${i}/communications/${j}`, `Unknown communication kind "${comm}".`);
          }
        });
      });
    }
  }

  return problems.length
    ? { state: 'unreadable', relations: [], problems }
    : { state: 'readable', relations: parsed, problems: [] };
}

/** Read `$extensions["com.suse.lolly"].relations` from a token document. */
export function brandRelationsOf(doc: unknown): BrandRelationsReading {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return brandRelationsReading(record(ext) ? ext.relations : undefined, { doc });
}

/** Look up a single readable relation by id. */
export function findBrandRelation(doc: unknown, id: string | null | undefined): BrandRelationV1 | null {
  const clean = readRelation(id);
  if (!clean) return null;
  const reading = brandRelationsOf(doc);
  if (reading.state !== 'readable') return null;
  return reading.relations.find(r => r.id === clean) ?? null;
}

/**
 * True when `ground` matches at least one entry in `allowed`:
 * - `'light' | 'dark' | 'photo'` matches `ground.surface`
 * - `#rrggbb` matches `ground.colour` within sRGB Euclidean distance `tolerance`.
 */
export function groundMatchesAllowed(
  ground: { surface: 'light' | 'dark' | 'photo'; colour: string | null },
  allowed: readonly string[],
  tolerance = RELATION_GROUND_TOLERANCE,
): boolean {
  const actualRgb = ground.colour ? parseColorToSrgb8(ground.colour) : null;
  for (const raw of allowed) {
    const entry = raw.trim().toLowerCase();
    if (entry === ground.surface) return true;
    if (HEX6.test(entry) && actualRgb) {
      const targetRgb = parseColorToSrgb8(entry);
      if (!targetRgb) continue;
      const dr = actualRgb[0] - targetRgb[0];
      const dg = actualRgb[1] - targetRgb[1];
      const db = actualRgb[2] - targetRgb[2];
      if (Math.sqrt(dr * dr + dg * dg + db * db) <= tolerance) return true;
    }
  }
  return false;
}

/** Pick the first declared mark of a relation allowed on `ground`, or null. */
export function relationMarkForGround(
  relation: BrandRelationV1 | null | undefined,
  ground: { surface: 'light' | 'dark' | 'photo'; colour: string | null },
  tolerance = RELATION_GROUND_TOLERANCE,
): string | null {
  if (!relation?.marks?.length) return null;
  for (const mark of relation.marks) {
    if (groundMatchesAllowed(ground, mark.grounds, tolerance)) return mark.asset;
  }
  return null;
}

/** Collect every mark asset id declared by any relation in the design system. */
export function allRelationMarkIds(doc: unknown): Set<string> {
  const reading = brandRelationsOf(doc);
  const ids = new Set<string>();
  if (reading.state !== 'readable') return ids;
  for (const rel of reading.relations) {
    for (const mark of rel.marks ?? []) {
      if (mark.asset.trim()) ids.add(stripAssetModifiers(mark.asset.trim()));
    }
  }
  return ids;
}

/** Look up a `{relation.<key>}` placeholder value from a relation record. */
export function relationFieldValue(relation: BrandRelationV1, key: string): string | undefined {
  if (key === 'id') return relation.id;
  if (key === 'label') return relation.label;
  if (key === 'role') return relation.role;
  if (key === 'line') return relation.line;
  if (key === 'place') return relation.place;
  if (key === 'kit') return relation.kit ?? undefined;
  return undefined;
}

const RELATION_PLACEHOLDER_RE = /\{relation\.([a-zA-Z0-9_-]{1,64})\}/g;

/** Replace `{relation.label}`, `{relation.line}`, etc. placeholders in text. */
export function resolveRelationPlaceholders(text: string, relation: BrandRelationV1): string {
  if (!text.includes('{relation.')) return text;
  return text.replace(RELATION_PLACEHOLDER_RE, (full, key: string) => {
    const val = relationFieldValue(relation, key);
    return val !== undefined ? val : full;
  });
}

/**
 * Check every visible layer that draws a declared relation mark against that
 * mark's allowed `grounds` list (plan 391 D7).
 */
export function checkRelationMarkGrounds(
  boxes: unknown,
  doc: unknown,
  opts: {
    theme?: string;
    selection?: Record<string, string>;
    background?: unknown;
  } = {},
): RelationHouseFinding[] {
  const reading = brandRelationsOf(doc);
  if (reading.state !== 'readable' || !reading.relations.length || !Array.isArray(boxes)) return [];

  const markMap = new Map<string, { relation: BrandRelationV1; mark: BrandRelationMarkV1 }>();
  for (const relation of reading.relations) {
    for (const mark of relation.marks ?? []) {
      const base = stripAssetModifiers(mark.asset.trim());
      if (base && !markMap.has(base)) markMap.set(base, { relation, mark });
    }
  }
  if (!markMap.size) return [];

  const rows = boxes.filter(record);
  const tokens = createTokenSet(doc, {
    ...(opts.theme ? { theme: opts.theme } : {}),
    ...(opts.selection ? { selection: opts.selection } : {}),
  });
  const readColour = surfaceColourResolver(tokens);
  const findings: RelationHouseFinding[] = [];

  for (let index = 0; index < rows.length && index < 5000; index++) {
    const row = rows[index]!;
    if (row.hidden === true || row.hidden === 'true') continue;
    const raw = typeof row.image === 'string'
      ? row.image
      : record(row.image) && typeof row.image.id === 'string'
        ? row.image.id
        : '';
    if (!raw) continue;
    const alias = aliasPath(raw);
    const resolved = alias ? tokens.resolve(alias) : raw;
    if (typeof resolved !== 'string') continue;
    const base = stripAssetModifiers(resolved);
    const entry = markMap.get(base);
    if (!entry) continue;

    const ground = groundUnderDesignLayer(
      rows,
      index,
      opts.background !== undefined ? { background: opts.background } : {},
      readColour,
    );
    if (!ground) continue;
    if (groundMatchesAllowed(ground, entry.mark.grounds)) continue;

    const layerId = typeof row.id === 'string' ? row.id : '';
    const artboardId = typeof row.frame === 'string' && row.frame ? row.frame : undefined;
    const groundDesc = ground.surface === 'photo'
      ? 'a photograph'
      : ground.colour ? `${ground.colour} (${ground.surface})` : `a ${ground.surface} surface`;
    const alternatives = (entry.relation.marks ?? [])
      .filter(m => groundMatchesAllowed(ground, m.grounds))
      .map(m => m.asset);
    const suggestion = alternatives.length
      ? ` Use ${alternatives.join(' or ')} instead.`
      : '';
    findings.push({
      ruleId: `relation.${entry.relation.id}.ground`,
      kind: 'logo-surface',
      layerId,
      ...(artboardId ? { artboardId } : {}),
      field: 'image',
      value: base,
      expected: alternatives.length ? alternatives.join(', ') : entry.mark.grounds.join(', '),
      message: `${entry.relation.label} mark "${base}" is placed on ${groundDesc}, outside its allowed grounds (${entry.mark.grounds.join(', ')}).${suggestion}`,
      requirement: 'advisory',
    });
  }
  return findings;
}

/**
 * Convert a `PartnerKitV1`-shaped record into a `BrandRelationV1` so a collaboration
 * template using `$relation` / `--relation=<id>` works identically with a kit or a
 * declared relation (plan 391 M8).
 */
export function relationFromPartnerKit(kit: unknown): BrandRelationV1 | null {
  if (!record(kit) || typeof kit.id !== 'string' || !kit.id.trim() || typeof kit.label !== 'string' || !kit.label.trim()) {
    return null;
  }
  const marks: BrandRelationMarkV1[] = [];
  if (record(kit.logos)) {
    const add = (surface: string, grounds: string[]): void => {
      const entry = (kit.logos as Record<string, unknown>)[surface];
      const asset = record(entry) && typeof entry.id === 'string' ? entry.id.trim() : '';
      if (asset) marks.push({ asset, grounds });
    };
    add('light', ['light']);
    add('dark', ['dark', 'photo']);
    add('mono', ['light', 'dark']);
    add('mark', ['light', 'dark']);
  }
  const usage = record(kit.usage) ? kit.usage : null;
  const line = usage && typeof usage.statement === 'string' && usage.statement.trim()
    ? usage.statement.trim().slice(0, BRAND_RELATION_LINE_MAX)
    : undefined;
  return {
    id: kit.id.trim(),
    label: kit.label.trim(),
    role: 'partner',
    ...(marks.length ? { marks } : {}),
    ...(line ? { line } : {}),
    kit: kit.id.trim(),
  };
}

/**
 * Resolve `$relation` / `--relation` on a Design document during authoring expansion
 * (plan 391 M8): records `values.__relation`, resolves `{relation.*}` text placeholders
 * and `{relation.mark}` / `{relation.mark.<surface>}` image placeholders on rows.
 */
export function applyDesignRelation(
  holder: Record<string, unknown>,
  doc: Record<string, unknown>,
  rows: Record<string, unknown>[],
  values: Record<string, unknown>,
  notes: Array<{ path: string; code: string; message: string }>,
  opts: { at: string; brief?: unknown; relation?: string | null; relationKit?: unknown },
): void {
  const raw = holder.$relation !== undefined ? holder.$relation : doc.$relation;
  const pointer = holder.$relation !== undefined ? `${opts.at}/$relation` : '/$relation';
  const docRelation = readRelation(raw);
  if (raw !== undefined && !docRelation) {
    throw new Error(`${pointer}: expected a nonblank relation id of at most 160 characters.`);
  }
  const relationId = readRelation(opts.relation) ?? docRelation;
  if (!relationId) return;
  values.__relation = relationId;

  const brief = record(opts.brief) ? opts.brief : {};
  const fromTokens = brief.tokens !== undefined ? findBrandRelation(brief.tokens, relationId) : null;
  const fromKit = opts.relationKit !== undefined ? relationFromPartnerKit(opts.relationKit) : null;
  const resolved = fromTokens ?? (fromKit && fromKit.id === relationId ? fromKit : null);
  if (!resolved) {
    const code = brief.tokens !== undefined || opts.relationKit !== undefined ? 'relation.unknown' : 'relation.unchecked';
    const message = code === 'relation.unknown'
      ? `Relation ${JSON.stringify(relationId)} is not declared by this design system or supplied kit.`
      : 'The brand relation could not be checked: no design system token document or kit was supplied.';
    notes.push({ path: pointer, code, message });
    return;
  }

  const pickMark = (surface?: string): string | null => {
    if (!resolved.marks?.length) return null;
    if (surface === 'light' || surface === 'dark' || surface === 'photo') {
      const hit = resolved.marks.find(m => m.grounds.includes(surface));
      if (hit) return hit.asset;
    }
    if (surface === 'mono') {
      const hit = resolved.marks.find(m => m.asset.endsWith('/mono'));
      if (hit) return hit.asset;
    }
    return resolved.marks[0]!.asset;
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    let next: Record<string, unknown> | null = null;
    if (typeof row.text === 'string' && row.text.includes('{relation.')) {
      const replaced = resolveRelationPlaceholders(row.text, resolved);
      if (replaced !== row.text) next = { ...row, text: replaced };
    }
    if (typeof row.image === 'string' && row.image.startsWith('{relation.mark')) {
      const match = /^\{relation\.mark(?:\.(light|dark|photo|mono))?\}$/.exec(row.image.trim());
      if (match) {
        const mark = pickMark(match[1]);
        if (mark) next = { ...(next ?? row), image: mark };
      }
    }
    if (next) rows[i] = next;
  }
}
