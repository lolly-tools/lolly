// SPDX-License-Identifier: MPL-2.0
/**
 * Declared scales (plan 381). A scale is a brand role with `group: "scale"` whose
 * token resources are its steps in order:
 *
 *   brandSystem.roles[]  { id: "tide", label: "Tide", group: "scale",
 *                          resources: [ { type: "token", path: "color.ramp.tide.1" }, ... ] }
 *
 * `readScales` gives each scale with its steps' values in one selection, which is what
 * `host.tokens.inspect()` returns as `scales`. `nearestScaleStep` finds the declared step
 * closest to a colour, so a default can take a step the brand declares instead of a
 * colour worked out from two others. `declareScales` writes new scale roles.
 *
 * A document with no scale role reads as no scales, and nothing here paints a step.
 * Pure: documents are cloned before a write and nothing reads a clock.
 */
import type { BrandRoleV1 } from '@lolly-tools/core/brand-system-v1';
import type { TokenResolveOptions, TokenScale, TokenScaleStep, TokenSet } from './bridge/host-v1.ts';
import { brandSystemOf, brandSystemReadingOf } from './brand-system.ts';
import { deltaEOk } from './color-tools.ts';
import { systemFor } from './colour-roles.ts';
import { colorToHexString, parseColor } from './css-color.ts';
import { modeAxis, readTokenAxes } from './token-axes.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { colorToHex, createTokenSet, printableText, toSwatch } from './tokens.ts';

type Rec = Record<string, unknown>;
const record = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);

/** The role group that marks a scale. */
export const SCALE_GROUP = 'scale';
/** The most steps one scale reads. */
export const MAX_SCALE_STEPS = 64;
/** A scale id Lolly writes: lowercase letters, digits and hyphens, starting with a letter. */
export const SCALE_ID = /^[a-z][a-z0-9-]{0,47}$/;
const MAX_LABEL = 80;
const MAX_DESCRIPTION = 600;
const ROLES_POINTER = `/$extensions/${TOKEN_EXT.replace(/~/g, '~0').replace(/\//g, '~1')}/brandSystem/roles`;

export interface ScaleIssue {
  /** JSON pointer to what was left out. */
  pointer: string;
  message: string;
}

export interface ScalesReading {
  scales: TokenScale[];
  issues: ScaleIssue[];
}

function stepOf(set: TokenSet, path: string): TokenScaleStep {
  const entry = set.get(path);
  if (!entry) return { path, type: null, value: null };
  if (entry.type === 'color') return { path, type: 'color', value: toSwatch(entry).value || null };
  return { path, type: entry.type, value: entry.value === undefined ? null : structuredClone(entry.value) };
}

/** True when the document's brand record declares at least one scale. */
export function declaresScales(doc: unknown): boolean {
  return brandSystemOf(doc)?.roles.some(role => role.group === SCALE_GROUP) ?? false;
}

/**
 * The document's scales in the record's order, each step read in one selection. A record
 * that does not validate gives none (its problems are reported where the record is read).
 * An asset resource, a repeated step and every step past the 64th are left out, each
 * reported with its JSON pointer; a step whose token is missing stays, with no value.
 */
export function readScales(doc: unknown, opts: TokenResolveOptions = {}): ScalesReading {
  const issues: ScaleIssue[] = [];
  const system = brandSystemOf(doc);
  const declared = (system?.roles ?? []).map((role, index) => ({ role, index })).filter(({ role }) => role.group === SCALE_GROUP);
  if (!declared.length) return { scales: [], issues };
  const set = createTokenSet(doc, opts);
  const scales = declared.map(({ role, index }): TokenScale => {
    const steps: TokenScaleStep[] = [];
    const seen = new Set<string>();
    let over = false;
    role.resources.forEach((resource, j) => {
      const pointer = `${ROLES_POINTER}/${index}/resources/${j}`;
      if (resource.type !== 'token') { issues.push({ pointer, message: 'A scale step is a token. This asset is left out.' }); return; }
      if (seen.has(resource.path)) { issues.push({ pointer, message: 'This step repeats an earlier one and is left out.' }); return; }
      if (steps.length >= MAX_SCALE_STEPS) {
        if (!over) issues.push({ pointer, message: `A scale reads its first ${MAX_SCALE_STEPS} steps. The rest are left out.` });
        over = true;
        return;
      }
      seen.add(resource.path);
      steps.push(stepOf(set, resource.path));
    });
    const label = printableText(role.label).slice(0, MAX_LABEL) || role.id;
    const description = printableText(role.description).slice(0, MAX_DESCRIPTION);
    return { id: role.id, label, ...(description ? { description } : {}), steps };
  });
  return { scales, issues };
}

/** The declared step nearest a colour, with its place in the scale and its distance (ΔEOK). */
export interface NearestScaleStep {
  index: number;
  path: string;
  /** The step's colour, as the scale gives the step. */
  value: string;
  distance: number;
}

/**
 * The step of a scale closest to `colour` by ΔEOK, or null when the colour does not read
 * or no step is a colour. A tie goes to the earlier step, so the answer is the same on
 * every host.
 */
export function nearestScaleStep(scale: Pick<TokenScale, 'steps'> | null | undefined, colour: string): NearestScaleStep | null {
  if (!scale || !Array.isArray(scale.steps) || typeof colour !== 'string') return null;
  const target = parseColor(colour);
  if (!target || target.alpha <= 0) return null;
  // Compared as opaque hex, the one form every colour reader here takes.
  const from = colorToHexString({ ...target, alpha: 1 });
  let best: NearestScaleStep | null = null;
  for (let index = 0; index < scale.steps.length; index++) {
    const step = scale.steps[index];
    if (!step || typeof step.value !== 'string') continue;
    const parsed = parseColor(step.value);
    if (!parsed || parsed.alpha <= 0) continue;
    const distance = deltaEOk(from, colorToHexString({ ...parsed, alpha: 1 }));
    if (!Number.isFinite(distance)) continue;
    if (!best || distance < best.distance) best = { index, path: step.path, value: step.value, distance };
  }
  return best;
}

/** A scale to write: its id, words and step token paths in order. */
export interface ScaleSpec {
  id: string;
  label: string;
  description?: string;
  steps: readonly string[];
}

export type ScaleEdit = { ok: true; doc: Rec; changed: boolean } | { ok: false; reasons: string[] };

/**
 * Add scale roles to the document's brand record, creating the record when the document
 * has none. Each step must be a colour in every look, an id must be new to the record, and
 * a scale holds from 2 to 64 steps. Nothing is written unless every scale passes.
 */
export function declareScales(doc: unknown, specs: readonly ScaleSpec[]): ScaleEdit {
  if (!record(doc)) return { ok: false, reasons: ['This is not a token document.'] };
  if (!specs.length) return { ok: true, doc, changed: false };
  const reading = brandSystemReadingOf(doc);
  if (reading.state === 'unreadable') return { ok: false, reasons: ['The brand record in this file does not validate, so Lolly keeps it untouched. Correct the file first.'] };
  const taken = new Set((reading.system?.roles ?? []).map(role => role.id));
  const mode = modeAxis(readTokenAxes(doc).axes);
  const sets = mode ? mode.options.map(option => createTokenSet(doc, { selection: { [mode.group]: option.id } })) : [createTokenSet(doc)];
  const reasons: string[] = [];
  const roles: BrandRoleV1[] = [];
  for (const spec of specs) {
    const id = spec.id;
    if (typeof id !== 'string' || !SCALE_ID.test(id)) { reasons.push(`A scale id is lowercase letters, digits and hyphens, starting with a letter: ${JSON.stringify(id)} is not one.`); continue; }
    if (taken.has(id)) { reasons.push(`The id ${id} is already a role in this design system.`); continue; }
    taken.add(id);
    const label = printableText(spec.label);
    if (!label || label.length > MAX_LABEL) reasons.push(`The scale ${id} needs a label of 1 to ${MAX_LABEL} characters.`);
    const description = printableText(spec.description ?? '');
    if (description.length > MAX_DESCRIPTION) reasons.push(`The description of the scale ${id} can have at most ${MAX_DESCRIPTION} characters.`);
    const steps = Array.isArray(spec.steps) ? [...spec.steps] : [];
    if (steps.length < 2 || steps.length > MAX_SCALE_STEPS) reasons.push(`The scale ${id} needs from 2 to ${MAX_SCALE_STEPS} steps.`);
    if (new Set(steps).size !== steps.length) reasons.push(`The scale ${id} lists a step twice.`);
    for (const path of steps.slice(0, MAX_SCALE_STEPS)) {
      if (typeof path !== 'string' || !path || path.length > 500
        || !sets.every(set => set.get(path)?.type === 'color' && typeof colorToHex(set.resolve(path)) === 'string')) {
        reasons.push(`The step ${String(path)} of the scale ${id} is not a colour in every look.`);
      }
    }
    roles.push({ id, label, ...(description ? { description } : {}), group: SCALE_GROUP, resources: steps.map(path => ({ type: 'token' as const, path })) });
  }
  if (reasons.length) return { ok: false, reasons };
  const next = structuredClone(doc);
  const system = systemFor(next);
  if (!Array.isArray(system.roles)) system.roles = [];
  (system.roles as unknown[]).push(...roles);
  if (brandSystemReadingOf(next).state !== 'readable') return { ok: false, reasons: ['Those scales would leave the brand record invalid, so they were not added.'] };
  return { ok: true, doc: next, changed: true };
}
