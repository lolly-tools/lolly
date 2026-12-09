// SPDX-License-Identifier: MPL-2.0
/**
 * What a headless render does when a document, a tool or a design system asks for a font
 * family that has no font file here: the CLI, the MCP server and every other Node caller
 * read the same rule from this module.
 *
 * The evidence is the export's text report (`ExportTextReport`, plan 383). Every emitter
 * that draws words records, for the first family of each run's stack, the family that
 * drew them and why another face drew them, and `why: 'no-file'` is a family with no
 * file on this host. The report is the one record both tiers give back: the Node
 * emitters fill one directly, and the browser tier sends its own over the console. So
 * the rule reads the report and never the emitters.
 *
 * Not a missing font, and never a failure:
 *   - a CSS generic or system keyword (`sans-serif`, `system-ui`, `-apple-system`), which
 *     asks for no particular face and is drawn in the design system's own face;
 *   - a family a font row gives a stand-in for (plan 376), recorded as the way it drew
 *     with the stand-in as the drawing face, and with no `why`;
 *   - a line handed to the next face, or to a fallback font for its script, because the
 *     first face lacks one of its characters (`why: 'no-glyph'`).
 *
 * `fail` is the default. `fallback` keeps the older behaviour, drawing in the next face
 * and carrying on, and the caller warns with the family.
 */
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import type { TextReportBuilder } from '@lolly/engine';
import { fontStandInOf, recordTextEmission } from './text-report-emission.ts';

/** `fail` stops the render with nothing written; `fallback` draws another face and warns. */
export type MissingFontPolicy = 'fail' | 'fallback';

export const MISSING_FONT_POLICIES: readonly MissingFontPolicy[] = ['fail', 'fallback'];

export const DEFAULT_MISSING_FONT_POLICY: MissingFontPolicy = 'fail';

/**
 * The policy a caller asked for. Absent or empty is the default (`fail`); any value
 * other than `fail` or `fallback` is null, which the caller refuses as a usage error.
 */
export function parseMissingFontPolicy(value: unknown): MissingFontPolicy | null {
  if (value === undefined || value === null) return DEFAULT_MISSING_FONT_POLICY;
  const v = String(value).trim().toLowerCase();
  if (!v) return DEFAULT_MISSING_FONT_POLICY;
  return v === 'fail' || v === 'fallback' ? v : null;
}

/**
 * CSS generic families, the system-font keywords browsers accept beside them, and the
 * CSS-wide keywords. None asks for a particular face, so none is ever a missing font.
 */
const GENERIC_FAMILY = /^(?:serif|sans-serif|monospace|cursive|fantasy|math|emoji|fangsong|system-ui|ui-[\w-]+|-apple-system|blinkmacsystemfont|inherit|initial|unset|revert|revert-layer)$/i;

/** Whether `family` is a generic or keyword rather than a named family. Quotes are ignored. */
export function isGenericFontFamily(family: string): boolean {
  const name = String(family ?? '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  return !name || name.startsWith('var(') || GENERIC_FAMILY.test(name);
}

/** One named family with no font file here, as the text report records the family. */
export interface MissingFont {
  /** The family, spelled as the run asked for the family. */
  family: string;
  /** The faces that drew its lines instead, in report order. Empty when the lines were kept as live text. */
  drawnBy: string[];
  /** How the lines were written: outlined or embedded in another face, kept live, or drawn as a picture. */
  how: Array<ExportTextReport['faces'][number]['how']>;
  /** Lines in this family, across every report read. */
  runs: number;
}

/**
 * Every named family with no font file in `reports`, one entry per family (matched
 * without regard to case), in the order the families first appear.
 */
export function missingFonts(...reports: Array<ExportTextReport | null | undefined>): MissingFont[] {
  const out = new Map<string, MissingFont>();
  for (const report of reports) {
    for (const face of report?.faces ?? []) {
      if (face.why !== 'no-file' || isGenericFontFamily(face.asked)) continue;
      const key = face.asked.trim().toLowerCase();
      let entry = out.get(key);
      if (!entry) { entry = { family: face.asked.trim(), drawnBy: [], how: [], runs: 0 }; out.set(key, entry); }
      entry.runs += face.runs;
      if (!entry.how.includes(face.how)) entry.how.push(face.how);
      const drawn = face.drawn.trim();
      if (face.how !== 'live' && face.how !== 'pictured' && drawn && drawn.toLowerCase() !== key && !entry.drawnBy.includes(drawn)) entry.drawnBy.push(drawn);
    }
  }
  return [...out.values()];
}

/** The slice of an input-model item this module reads. */
interface ModelSlice { id: string; type?: string; value?: unknown }

const sameFamily = (value: unknown, key: string): boolean =>
  typeof value === 'string' && value.split(',')[0]!.trim().replace(/^(['"])(.*)\1$/, '$2').trim().toLowerCase() === key;

/**
 * Where a render asks for `family`, as far as its inputs show: each input whose value is
 * that family (or a stack that starts with the family), and each row of a repeating
 * input whose `font` field is that family, which is how a Lolly Design text layer picks a
 * face. A family that comes from a design system's font token, or from a tool's own
 * stylesheet, is used by no input, so the answer is empty.
 */
export function fontLocations(model: readonly ModelSlice[] | null | undefined, family: string): string[] {
  const key = family.trim().toLowerCase();
  const out: string[] = [];
  for (const item of model ?? []) {
    if (sameFamily(item.value, key)) out.push(`input "${item.id}"`);
    if (!Array.isArray(item.value)) continue;
    const layers: string[] = [];
    item.value.forEach((row, index) => {
      if (!row || typeof row !== 'object') return;
      const r = row as Record<string, unknown>;
      if (!sameFamily(r.font, key) && !sameFamily(r.fontFamily, key)) return;
      layers.push(typeof r.id === 'string' && r.id ? r.id : String(index + 1));
    });
    if (layers.length) out.push(`${item.id === 'boxes' ? 'layer' : `${item.id} row`}${layers.length === 1 ? '' : 's'} ${layers.map(l => `"${l}"`).join(', ')}`);
  }
  return out;
}

/** Each family in plain words, with what the caller knows about where the render asks for the family. */
function describe(missing: readonly MissingFont[], where?: (family: string) => readonly string[]): string {
  const one = (m: MissingFont): string => {
    const at = where?.(m.family) ?? [];
    return `"${m.family}"${at.length ? ` (${at.join('; ')})` : ''}`;
  };
  const parts = missing.map(one);
  return parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** What happened to the lines, for the fallback warning: which face drew them, or that they stayed live. */
function drawnWords(missing: readonly MissingFont[], liveWords?: string): string {
  const drawn = [...new Set(missing.flatMap(m => m.drawnBy))];
  const live = missing.some(m => m.how.includes('live'));
  const pictured = missing.some(m => m.how.includes('pictured'));
  const said: string[] = [];
  if (drawn.length) said.push(`drawn in ${drawn.join(', ')}`);
  if (live) said.push(liveWords ?? 'kept as live text, which each reader\'s machine draws in its own fonts');
  if (pictured) said.push('drawn as a picture of the browser\'s own text');
  return said.length ? said.join('; ') : 'drawn in another face';
}

/**
 * `liveWords` for a picture (PNG, JPEG, BMP and the rest): a line kept as text on the way
 * to the picture is drawn by the renderer, in a face it finds under that name or its own.
 */
export const PICTURE_LIVE_WORDS = 'drawn by the renderer in a face of that name if it has one, or in another face';

export interface MissingFontMessageOpts {
  /** How this caller asks for the fallback, for the failure message (`--missing-font=fallback`). */
  fallbackHint: string;
  /** Where the render asks for a family (inputs, layers, lines), when the caller knows. */
  where?: (family: string) => readonly string[];
  /**
   * What became of lines kept as live text, when the file is not the one the report
   * describes: a picture drawn from that text draws them in a face the drawing browser
   * picks, not in each reader's fonts.
   */
  liveWords?: string;
}

/** The failure message: every missing family, what to do, and how to accept another face. */
export function missingFontFailure(missing: readonly MissingFont[], opts: MissingFontMessageOpts): string {
  const plural = missing.length > 1;
  return `${describe(missing, opts.where)} ${plural ? 'have' : 'has'} no font file here, so nothing was written. `
    + `Add the font file to the design system or the catalog, or pick a font this design system has. `
    + `To draw ${plural ? 'those lines' : 'the lines'} in another face instead, ${opts.fallbackHint}.`;
}

/** The fallback warning: every missing family and what drew its lines. */
export function missingFontWarning(missing: readonly MissingFont[], opts: Omit<MissingFontMessageOpts, 'fallbackHint'> = {}): string {
  const plural = missing.length > 1;
  const runs = missing.reduce((n, m) => n + m.runs, 0);
  return `${describe(missing, opts.where)} ${plural ? 'have' : 'has'} no font file here. `
    + `${runs} ${runs === 1 ? 'line was' : 'lines were'} ${drawnWords(missing, opts.liveWords)}.`;
}

/** A render stopped because a named family has no font file, with every family it found. */
export class MissingFontError extends Error {
  readonly code = 'MISSING_FONT';
  readonly families: string[];
  constructor(message: string, missing: readonly MissingFont[]) {
    super(message);
    this.name = 'MissingFontError';
    this.families = missing.map(m => m.family);
  }
}

/**
 * Apply `policy` to the faces in `reports`. Nothing missing returns []. Under `fail` a
 * missing family throws `MissingFontError`. Under `fallback` the families are handed to
 * `warn` once, as one sentence, and returned.
 */
export function enforceMissingFonts(
  reports: ReadonlyArray<ExportTextReport | null | undefined>,
  policy: MissingFontPolicy,
  opts: MissingFontMessageOpts & { warn?: (message: string, missing: MissingFont[]) => void },
): MissingFont[] {
  const missing = missingFonts(...reports);
  if (!missing.length) return missing;
  if (policy === 'fail') throw new MissingFontError(missingFontFailure(missing, opts), missing);
  opts.warn?.(missingFontWarning(missing, opts), missing);
  return missing;
}

/** The families a Design document's font tokens stand for, as its design system gives them. */
export interface DesignLayerFonts { brand: string; display?: string; mono?: string }

/**
 * The family a Design text layer's `font` asks for: a role (`sans`, `display`, `mono`)
 * is the design system's family for it, and any other value is a family name. Mirrors
 * `familyOf` in engine design-text-measure.ts, which the canvas measures with.
 */
export function designLayerFamily(token: unknown, fonts: DesignLayerFonts): string {
  const t = typeof token === 'string' ? token.trim() : '';
  if (t === 'sans' || t === '') return fonts.brand;
  if (t === 'display') return fonts.display || fonts.brand;
  if (t === 'mono') return fonts.mono || fonts.brand;
  return t.replace(/[^\w -]/g, '').trim() || fonts.brand;
}

/**
 * Record in `report` whether each visible text layer of a Design document has a face
 * here, without drawing it: the font check for a Design picture the browser tier draws,
 * which sends no text report back. Each layer is looked up at its own weight and then at
 * 400, upright, so a weight the family lacks is not taken for a missing family. Words in
 * a run of another font inside a layer, and text stories, are not looked at.
 */
export async function probeDesignLayerFonts(
  rows: unknown,
  fonts: DesignLayerFonts,
  fontUrl: (family: string, opts: { weight?: number; italic?: boolean }) => Promise<object | null | undefined>,
  report: TextReportBuilder,
): Promise<void> {
  if (!Array.isArray(rows)) return;
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    if (r.kind !== 'text' || r.textStory || r.hidden === true || !String(r.text ?? '').trim()) continue;
    const family = designLayerFamily(r.font, fonts);
    if (isGenericFontFamily(family)) continue;
    const weight = Number(r.weight);
    const font = (Number.isFinite(weight) && weight > 0 ? await fontUrl(family, { weight, italic: false }) : null)
      ?? await fontUrl(family, { weight: 400, italic: false });
    if (font) {
      const standIn = fontStandInOf(font);
      recordTextEmission(report, family, 'outlined', { face: { family }, ...(standIn ? { standIn } : {}) });
    } else {
      recordTextEmission(report, family, 'live', { reportWhy: 'no-file' });
    }
  }
}
